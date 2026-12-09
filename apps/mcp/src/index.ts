import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createClient } from './client.ts'
import { createServer } from './server.ts'

const { LASTRO_API_URL = 'https://d3f2v11kh1v87k.cloudfront.net', LASTRO_API_KEY } = process.env
if (!LASTRO_API_KEY) {
  // stdout é o canal do protocolo: avisos vão para stderr.
  console.error('defina LASTRO_API_KEY (Configurações > Chaves de API)')
  process.exit(1)
}

await createServer(createClient(LASTRO_API_URL, LASTRO_API_KEY)).connect(new StdioServerTransport())
