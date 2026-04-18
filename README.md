# Cloud-Native Node.js App on AWS ECS

## 🚀 Overview
Deployed a containerized Node.js API to AWS ECS (Fargate) with an Application Load Balancer.

## 🧱 Architecture
[screenshot]

## ⚙️ Tech Stack
- Node.js
- Docker
- AWS ECS (Fargate)
- AWS ECR
- Application Load Balancer
- VPC / IGW

## 📦 Deployment Steps
1. Dockerized app
2. Pushed to ECR
3. Created ECS cluster/service
4. Configured ALB + target group
5. Fixed networking + health checks

## 🌍 Live Demo
[screenshot of curl/browser]

## 🧠 Challenges & Solutions
- ARM vs AMD → rebuilt with buildx
- IGW not attached → fixed route
- Health check failing → added `/` route + 0.0.0.0

## 📸 Screenshots
[ECS, ECR, ALB, Target group]