# Deploy do front na AWS

O site estático (React + Vite) é publicado em **S3 privado + CloudFront**, provisionado por Terraform
em [`infra/terraform/web`](../infra/terraform/web). O deploy roda pelo GitHub Actions, sem chave de acesso
guardada.

```
GitHub Actions (push na main)
   |  OIDC: troca o token do GitHub por credenciais temporárias
   v
Papel IAM lastro-prod-web-deploy  (só a branch main pode assumir)
   |  s3 sync + create-invalidation
   v
S3 privado (sa-east-1) <--OAC-->  CloudFront  -->  visitantes (HTTPS, HTTP/3)
```

## O que é criado

| Recurso | Para quê |
|---|---|
| Bucket S3 `lastro-prod-web-<conta>` | Arquivos do site. Privado, criptografado (AES-256), com versionamento e limpeza de versões antigas após 30 dias |
| CloudFront com Origin Access Control | Único acesso ao bucket. HTTPS obrigatório, HTTP/3, compressão |
| Política de headers de segurança | CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy` |
| Erros 403 e 404 viram `/index.html` | As rotas do React Router (`/app/conta`) funcionam ao recarregar a página |
| Papel IAM de deploy + provedor OIDC | Permissão mínima: escrever no bucket e invalidar esta distribuição |
| Certificado ACM + registros Route 53 (opcional) | Domínio próprio |

Cache: `/assets/*` tem nome com hash e cache de 1 ano; `index.html` e o restante são sempre revalidados.

## Passo a passo (uma vez)

Requisitos: conta AWS, [AWS CLI](https://aws.amazon.com/cli/) e [Terraform](https://developer.hashicorp.com/terraform/install) 1.9 ou superior.

1. **Credenciais.** Use IAM Identity Center ou um usuário IAM com MFA, nunca a conta raiz:
   ```bash
   aws configure sso
   aws sts get-caller-identity   # confirma a conta
   ```
2. **Provisionar.**
   ```bash
   cd infra/terraform/web
   terraform init -backend-config="path=<pasta fora do repositório>/web.tfstate"
   terraform plan
   terraform apply
   ```
   Para domínio próprio, copie `terraform.tfvars.example` para `terraform.tfvars` e preencha
   `domain_name` e `hosted_zone_id`. Se a conta já tiver o provedor OIDC do GitHub, use
   `create_github_oidc_provider = false`.
3. **Variáveis do repositório.** Em GitHub, Settings > Secrets and variables > Actions > Variables,
   crie com os valores que o `terraform apply` imprimiu:

   | Variável | Origem |
   |---|---|
   | `AWS_DEPLOY_ROLE_ARN` | output `deploy_role_arn` |
   | `AWS_REGION` | output `region` |
   | `S3_BUCKET` | output `bucket_name` |
   | `CLOUDFRONT_DISTRIBUTION_ID` | output `distribution_id` |
   | `SITE_URL` | output `site_url` (usado em canonical, sitemap e Open Graph) |

4. **Publicar.** Qualquer push na `main` que mexa em `apps/web` dispara o deploy. Também dá para rodar
   manualmente em Actions > deploy > Run workflow.

Enquanto `AWS_DEPLOY_ROLE_ARN` não existir, o workflow de deploy é pulado e o CI continua verde.

## Segurança

- Sem chave de acesso no GitHub: o papel só pode ser assumido pela branch `main` deste repositório. O claim `sub`
  usa os IDs numéricos do dono e do repositório (formato imutável), então renomear ou recriar o repositório não
  herda a permissão. Para outro repositório, ajuste `github_subject_prefix` com o valor de
  `gh api repos/DONO/REPO/actions/oidc/customization/sub`.
- Bucket sem acesso público (as quatro travas ligadas) e política que libera leitura apenas para esta distribuição.
- A CSP fica em [`csp.txt`](../infra/terraform/web/csp.txt), e o teste `e2e/csp.spec.ts` roda o site inteiro com essa
  política: demo, Web Worker, QR code do 2FA e a prova de que script injetado é bloqueado.
- O estado do Terraform fica local por padrão. Antes de trabalhar em equipe, mova-o para um backend S3 com bloqueio.

## Custo estimado

Tráfego de portfólio cabe no nível gratuito do CloudFront (1 TB de saída por mês) e custa centavos no S3.
Se a conta tiver Route 53 para o domínio, a zona hospedada custa cerca de US$ 0,50 por mês.

Para remover tudo:

```bash
cd infra/terraform/web
terraform destroy
```

O bucket precisa estar vazio antes: `aws s3 rm s3://<bucket> --recursive`. Como o versionamento está ligado,
remova também as versões antigas.
