import os
import socket
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

AWS_REGION = os.getenv("AWS_REGION", os.getenv("AWS_DEFAULT_REGION", "ap-south-1"))
TABLE_NAME = os.getenv("TABLE_NAME", "CloudTaskTasks")
CLUSTER_NAME = os.getenv("CLUSTER_NAME", "ecs-python-cluster")
SERVICE_NAME = os.getenv("SERVICE_NAME", "ecs-python-service")

dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
table = dynamodb.Table(TABLE_NAME)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def json_safe(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    if isinstance(value, list):
        return [json_safe(item) for item in value]
    if isinstance(value, dict):
        return {key: json_safe(item) for key, item in value.items()}
    return value


def normalize_status(value: str | None) -> str:
    allowed = {"PENDING", "IN_PROGRESS", "COMPLETED"}
    status = (value or "PENDING").strip().upper()
    return status if status in allowed else "PENDING"


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/health")
def health():
    return jsonify(
        {
            "status": "healthy",
            "service": SERVICE_NAME,
            "region": AWS_REGION,
            "timestamp": utc_now(),
        }
    )


@app.get("/api/info")
def info():
    return jsonify(
        {
            "container_id": socket.gethostname(),
            "cluster": CLUSTER_NAME,
            "service": SERVICE_NAME,
            "region": AWS_REGION,
            "table": TABLE_NAME,
            "status": "Healthy",
            "timestamp": utc_now(),
        }
    )


@app.get("/api/tasks")
def list_tasks():
    try:
        response = table.scan()
        items = response.get("Items", [])

        while "LastEvaluatedKey" in response:
            response = table.scan(ExclusiveStartKey=response["LastEvaluatedKey"])
            items.extend(response.get("Items", []))

        items.sort(key=lambda item: item.get("created_at", ""), reverse=True)
        return jsonify({"tasks": json_safe(items)})
    except ClientError as error:
        app.logger.exception("Unable to list tasks")
        return jsonify({"message": error.response["Error"]["Message"]}), 500


@app.post("/api/tasks")
def create_task():
    payload = request.get_json(silent=True) or {}
    title = str(payload.get("title", "")).strip()

    if not title:
        return jsonify({"message": "Task title is required."}), 400

    now = utc_now()
    item = {
        "task_id": str(uuid.uuid4()),
        "title": title[:160],
        "status": normalize_status(payload.get("status")),
        "created_at": now,
        "updated_at": now,
    }

    try:
        table.put_item(Item=item)
        return jsonify({"task": item}), 201
    except ClientError as error:
        app.logger.exception("Unable to create task")
        return jsonify({"message": error.response["Error"]["Message"]}), 500


@app.patch("/api/tasks/<task_id>")
def update_task(task_id: str):
    payload = request.get_json(silent=True) or {}
    updates: list[str] = []
    values: dict[str, Any] = {":updated_at": utc_now()}
    names: dict[str, str] = {}
    updates.append("updated_at = :updated_at")

    if "title" in payload:
        title = str(payload.get("title", "")).strip()
        if not title:
            return jsonify({"message": "Task title cannot be empty."}), 400
        names["#title"] = "title"
        values[":title"] = title[:160]
        updates.append("#title = :title")

    if "status" in payload:
        values[":status"] = normalize_status(payload.get("status"))
        updates.append("#status = :status")
        names["#status"] = "status"

    if len(updates) == 1:
        return jsonify({"message": "No supported fields were provided."}), 400

    kwargs: dict[str, Any] = {
        "Key": {"task_id": task_id},
        "UpdateExpression": "SET " + ", ".join(updates),
        "ExpressionAttributeValues": values,
        "ReturnValues": "ALL_NEW",
        "ConditionExpression": "attribute_exists(task_id)",
    }
    if names:
        kwargs["ExpressionAttributeNames"] = names

    try:
        response = table.update_item(**kwargs)
        return jsonify({"task": json_safe(response["Attributes"])})
    except ClientError as error:
        code = error.response["Error"]["Code"]
        if code == "ConditionalCheckFailedException":
            return jsonify({"message": "Task not found."}), 404
        app.logger.exception("Unable to update task")
        return jsonify({"message": error.response["Error"]["Message"]}), 500


@app.delete("/api/tasks/<task_id>")
def delete_task(task_id: str):
    try:
        table.delete_item(
            Key={"task_id": task_id},
            ConditionExpression="attribute_exists(task_id)",
        )
        return jsonify({"message": "Task deleted successfully."})
    except ClientError as error:
        code = error.response["Error"]["Code"]
        if code == "ConditionalCheckFailedException":
            return jsonify({"message": "Task not found."}), 404
        app.logger.exception("Unable to delete task")
        return jsonify({"message": error.response["Error"]["Message"]}), 500


@app.errorhandler(404)
def not_found(_error):
    return jsonify({"message": "Route not found."}), 404


@app.errorhandler(500)
def internal_error(_error):
    return jsonify({"message": "Internal server error."}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=False)
