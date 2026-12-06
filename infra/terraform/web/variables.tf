variable "project" {
  description = "Nome do projeto, usado nos nomes dos recursos."
  type        = string
  default     = "lastro"
}

variable "environment" {
  description = "Ambiente (prod, staging)."
  type        = string
  default     = "prod"
}

variable "region" {
  description = "Região do bucket. sa-east-1 mantém os arquivos no Brasil."
  type        = string
  default     = "sa-east-1"
}

variable "github_repository" {
  description = "Repositório autorizado a publicar, no formato dono/nome."
  type        = string
  default     = "Pedroaruana/Lastro-fiscal"
}

variable "deploy_branch" {
  description = "Única branch autorizada a publicar."
  type        = string
  default     = "main"
}

variable "create_github_oidc_provider" {
  description = "Crie o provedor OIDC do GitHub. Use false se a conta já tiver um."
  type        = bool
  default     = true
}

variable "domain_name" {
  description = "Domínio próprio (ex.: app.lastro.com.br). Vazio usa o endereço do CloudFront."
  type        = string
  default     = ""
}

variable "hosted_zone_id" {
  description = "ID da zona do Route 53 do domínio. Obrigatório junto com domain_name."
  type        = string
  default     = ""
}

variable "price_class" {
  description = "PriceClass_All inclui os pontos de presença da América do Sul."
  type        = string
  default     = "PriceClass_All"
}
