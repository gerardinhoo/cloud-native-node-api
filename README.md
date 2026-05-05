# Cloud-Native Node.js API on AWS — ECS Fargate & EKS

Same Node.js + Express API, deployed two ways on AWS:

- **ECS Fargate** behind an Application Load Balancer (serverless containers).
- **Amazon EKS** with a managed node group and a Kubernetes `LoadBalancer` Service.

The goal is not to ship a product — it is to demonstrate the end-to-end
delivery path on both AWS container platforms with side-by-side proof:
build the image, push it to ECR, deploy it, route real traffic through it,
and verify it from outside AWS.

## Tech Stack

- **App:** Node.js, Express 5, Morgan, dotenv
- **Container:** Docker (multi-arch via `docker buildx`)
- **Registry:** Amazon ECR (private)
- **Compute (Path A):** Amazon ECS Fargate, Application Load Balancer
- **Compute (Path B):** Amazon EKS (Kubernetes 1.34), managed node group, `LoadBalancer` Service → Classic ELB
- **Networking:** VPC, public subnets, IGW, security groups, target groups

## Repo Layout

```
cloud-native-node-api/
├── src/                     # Express app (root, /health, /users)
├── Dockerfile               # node:18-alpine, port 3000
├── ecs/
│   └── screenshots/         # ECS deployment evidence
└── eks/
    ├── k8s/
    │   ├── deployment.yaml  # node-api Deployment, image from ECR
    │   └── service.yaml     # LoadBalancer Service on port 80 → 3000
    └── screenshots/         # EKS deployment evidence
```

## API Surface

| Method | Path      | Response                                       |
| ------ | --------- | ---------------------------------------------- |
| GET    | `/`       | `{"message":"API is running"}`                 |
| GET    | `/health` | `{"status":"UP","timestamp":"…"}`              |
| GET    | `/users`  | Static array used to verify routing end-to-end |

## Path A — ECS Fargate

1. Build a multi-arch image and push to ECR:
   ```bash
   docker buildx build --platform linux/amd64,linux/arm64 \
     -t <acct>.dkr.ecr.us-east-1.amazonaws.com/cloud-native-node-api:latest \
     --push .
   ```
2. Register an ECS task definition (`cloud-native-task`) using the ECR image, container port 3000.
3. Create an ECS Service on Fargate, attach to a target group fronted by an ALB.
4. Configure the ALB listener and target group health check (`/`).
5. Hit the ALB DNS to verify.

### Evidence

![ECS service overview — 1 desired, 1 running, deployment Success](ecs/screenshots/ecs-service-overview.png)

*The service is active, the desired/running count match, and the latest deployment reports Success.*

![ECS tasks list](ecs/screenshots/ecs-tasks.png)

*Task lifecycle: the live revision is Running while older Stopped tasks remain visible.*

![ALB target health — 1 Healthy / 0 Unhealthy](ecs/screenshots/ecs-alb-target-health.png)

*The ALB target group `cloud-native-tgt` reports the `node-api:3000` target as Healthy under `cloud-native-lb`.*

![ECR images](ecs/screenshots/ecr-images.png)

*ECR holds the immutable image artifacts (~46 MB) that both ECS and EKS pull at deploy time.*

## Path B — Amazon EKS

1. Provision the cluster (`cloud-native-eks`, Kubernetes 1.34) with a managed node group of 2 × t3.medium.
2. Configure `kubectl` against the cluster:
   ```bash
   aws eks update-kubeconfig --name cloud-native-eks --region us-east-1
   ```
3. Apply the manifests:
   ```bash
   kubectl apply -f eks/k8s/deployment.yaml
   kubectl apply -f eks/k8s/service.yaml
   ```
4. The `LoadBalancer` Service provisions a Classic ELB, exposing port 80 → 3000.
5. Hit the ELB DNS from Postman or a browser.

### Evidence

![EKS cluster active, K8s 1.34](eks/screenshots/eks-cluster.png)

*Cluster `cloud-native-eks` is healthy on Kubernetes 1.34.*

![EKS nodes — 2 × t3.medium Ready](eks/screenshots/eks-nodes.png)

*The managed node group `standard-workers` has two Ready nodes carrying the workload.*

![kubectl get pods — node-api 1/1 Running](eks/screenshots/kubectl-pods.png)

*The Deployment converged: pod `node-api-…` is `Running`, `1/1` Ready.*

![kubectl get svc — LoadBalancer with external ELB DNS](eks/screenshots/kubectl-svc.png)

*The `LoadBalancer` Service was reconciled into a real ELB DNS name.*

![Postman GET against the ELB — 200 OK in 133ms](eks/screenshots/eks-postman.png)

*External traffic reaches the pod and returns the expected JSON.*

![Browser DevTools — same response, mobile viewport](eks/screenshots/eks-browser.png)

*Cross-checked from a normal browser session with the Network panel showing the live response.*

## ECS vs EKS — what the comparison taught me

| Concern             | ECS Fargate                                | EKS                                            |
| ------------------- | ------------------------------------------ | ---------------------------------------------- |
| Mental model        | AWS-native, task definitions and services  | Kubernetes-native, Deployments and Services    |
| Operational surface | Smallest viable: no nodes to manage        | Larger: cluster + node group + manifests       |
| Cost at idle        | Per-task vCPU/memory billing               | Pay for the node group whether or not pods run |
| When I'd reach for it | One-off services, low ops budget         | Multi-service workloads, team familiar with K8s |
| LB integration      | First-class ALB target group               | `LoadBalancer` Service auto-provisions an ELB  |

The same image artifact in ECR is used by both platforms — the only thing
that differs is the runtime contract.

## Local Development

```bash
npm install
npm run dev   # nodemon on src/index.js, port 3000
```

```bash
# Smoke test
curl http://localhost:3000/         # {"message":"API is running"}
curl http://localhost:3000/health   # {"status":"UP","timestamp":"…"}
curl http://localhost:3000/users
```

## Known Issues / What I'd Improve Next

- Bump base image from `node:18-alpine` to `node:20-alpine` (Node 18 EOL).
- Switch the ALB / Service health check path to `/health` so the probe is
  independent of the real route.
- Replace the EKS `LoadBalancer` Service with an Ingress + AWS Load Balancer
  Controller so the K8s path uses an ALB (matching the ECS path) and
  per-host routing becomes possible.
- Add a GitHub Actions workflow that builds and pushes the image to ECR
  and triggers both an ECS service update and a `kubectl rollout` against
  EKS, so the dual-deployment story is also a one-button operation.
- Pin the Kubernetes manifests' image to a digest, not `:latest`, so
  rollouts are reproducible.
- Multi-AZ node group sizing and pod anti-affinity for the EKS path.

## License

ISC
