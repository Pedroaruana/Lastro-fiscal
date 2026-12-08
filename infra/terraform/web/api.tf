# API em Lambda (nível gratuito), atrás do mesmo CloudFront em /v1/*.
# Só é criada quando database_url é informada.

locals {
  api_enabled = nonsensitive(var.database_url != "")
  api_name    = "${var.project}-${var.environment}-api"
}

data "archive_file" "api" {
  count       = local.api_enabled ? 1 : 0
  type        = "zip"
  source_file = "${path.module}/../../../apps/api/dist/lambda/index.js"
  output_path = "${path.module}/.build/api.zip"
}

data "aws_iam_policy_document" "api_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api" {
  count              = local.api_enabled ? 1 : 0
  name               = local.api_name
  assume_role_policy = data.aws_iam_policy_document.api_trust.json
}

resource "aws_iam_role_policy_attachment" "api_logs" {
  count      = local.api_enabled ? 1 : 0
  role       = aws_iam_role.api[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_cloudwatch_log_group" "api" {
  count             = local.api_enabled ? 1 : 0
  name              = "/aws/lambda/${local.api_name}"
  retention_in_days = 14
}

resource "aws_lambda_function" "api" {
  count            = local.api_enabled ? 1 : 0
  function_name    = local.api_name
  role             = aws_iam_role.api[0].arn
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.api[0].output_path
  source_code_hash = data.archive_file.api[0].output_base64sha256
  memory_size      = 512
  timeout          = 15

  environment {
    variables = {
      DATABASE_URL  = var.database_url
      ORIGIN_SECRET = var.origin_secret
    }
  }

  # O código passa a ser publicado pelo GitHub Actions.
  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }

  depends_on = [aws_cloudwatch_log_group.api, aws_iam_role_policy_attachment.api_logs]
}

resource "aws_lambda_function_url" "api" {
  count              = local.api_enabled ? 1 : 0
  function_name      = aws_lambda_function.api[0].function_name
  authorization_type = "NONE"
}

# O endereço é público, mas a API recusa quem não traz o segredo que só o CloudFront envia.
resource "aws_lambda_permission" "url" {
  count                  = local.api_enabled ? 1 : 0
  statement_id           = "FunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.api[0].function_name
  principal              = "*"
  function_url_auth_type = "NONE"
}

resource "aws_lambda_permission" "invoke" {
  count                    = local.api_enabled ? 1 : 0
  statement_id             = "FunctionUrlInvoke"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.api[0].function_name
  principal                = "*"
  invoked_via_function_url = true
}
