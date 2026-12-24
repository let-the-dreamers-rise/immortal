#!/bin/sh
# Started by the Lambda Web Adapter layer. /var/runtime holds boto3.
export PYTHONPATH="/var/task:/var/task/lib:/var/runtime"
exec python -m uvicorn aws_app:app --host 127.0.0.1 --port "${AWS_LWA_PORT:-8080}"
