# CloudTask - Scalable Task Manager on AWS ECS Fargate

CloudTask is a containerized Flask application deployed on Amazon ECS Fargate.
It stores tasks in Amazon DynamoDB and exposes health and runtime information
through the same Application Load Balancer endpoint.

## Architecture

Browser -> Application Load Balancer -> ECS Fargate tasks -> DynamoDB

## Features

- Add, update and delete tasks
- Persistent storage in DynamoDB
- Responsive dashboard
- Application health endpoint
- Container, cluster, service and region information
- Docker health check
- Production Gunicorn server

## Local run

```powershell
docker build -t cloudtask .
docker run --rm -p 5000:5000 `
  -e AWS_REGION=ap-south-1 `
  -e TABLE_NAME=CloudTaskTasks `
  cloudtask
```

Local DynamoDB access requires valid AWS credentials. In ECS, use a task role
instead of embedding access keys.

## Environment variables

- `TABLE_NAME`
- `AWS_REGION`
- `CLUSTER_NAME`
- `SERVICE_NAME`
- `PORT`

## Health endpoint

`GET /health`
