output "site_url" {
  description = "Endereço do site."
  value       = local.use_domain ? "https://${var.domain_name}" : "https://${aws_cloudfront_distribution.web.domain_name}"
}

output "bucket_name" {
  description = "Bucket com os arquivos. Vira a variável S3_BUCKET no GitHub."
  value       = aws_s3_bucket.web.bucket
}

output "distribution_id" {
  description = "Vira a variável CLOUDFRONT_DISTRIBUTION_ID no GitHub."
  value       = aws_cloudfront_distribution.web.id
}

output "deploy_role_arn" {
  description = "Vira a variável AWS_DEPLOY_ROLE_ARN no GitHub."
  value       = aws_iam_role.deploy.arn
}

output "region" {
  description = "Vira a variável AWS_REGION no GitHub."
  value       = var.region
}

output "api_function_name" {
  description = "Vira a variável API_FUNCTION_NAME no GitHub."
  value       = local.api_enabled ? aws_lambda_function.api[0].function_name : ""
}
