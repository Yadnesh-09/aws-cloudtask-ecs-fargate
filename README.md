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

<!-- SCREENSHOTS_START -->

---

## Application Screenshots

<p align="center">
  <strong>CloudTask — AWS ECS Fargate Task Manager</strong>
</p>

<p align="center">
  A containerized task-management application deployed using Docker,
  Amazon ECR, ECS Fargate and an Application Load Balancer.
</p>

<p align="center">
  <a href="http://cloudtask-alb-1160152713.ap-south-1.elb.amazonaws.com">
    <strong>Open Live Application</strong>
  </a>
</p>

### Application Interface

<table>
  <tr>
    <td width="50%" align="center">
      <strong>CloudTask Home Page</strong>
      <br><br>
      <img
        src="screenshots/01-cloudtask-home.png"
        alt="CloudTask application home page"
        width="100%">
    </td>
    <td width="50%" align="center">
      <strong>Create a New Task</strong>
      <br><br>
      <img
        src="screenshots/02-create-task.png"
        alt="CloudTask create task form"
        width="100%">
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Task Dashboard</strong>
      <br><br>
      <img
        src="screenshots/03-task-dashboard.png"
        alt="CloudTask task-management dashboard"
        width="100%">
    </td>
    <td width="50%" align="center">
      <strong>Task Status Update</strong>
      <br><br>
      <img
        src="screenshots/04-task-status-update.png"
        alt="CloudTask task status update"
        width="100%">
    </td>
  </tr>
</table>

### Deployment Verification

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Application Health Endpoint</strong>
      <br><br>
      <img
        src="screenshots/05-health-endpoint.png"
        alt="CloudTask health endpoint response"
        width="100%">
    </td>
    <td width="50%" align="center">
      <strong>Amazon ECS Service</strong>
      <br><br>
      <img
        src="screenshots/06-ecs-service.png"
        alt="Amazon ECS Fargate service running tasks"
        width="100%">
    </td>
  </tr>
</table>

<p align="center">
  <em>
    Docker image stored in Amazon ECR and deployed through ECS Fargate
    with two running tasks behind an Application Load Balancer.
  </em>
</p>

<!-- SCREENSHOTS_END -->
