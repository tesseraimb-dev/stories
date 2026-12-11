// Classifica cada foto do imóvel por ambiente (fachada, sala, cozinha, suítes...)
// usando a API do Claude. Só roda se houver credencial da Anthropic no ambiente
// (ANTHROPIC_API_KEY, como secret do GitHub). Sem ela, as fotos ficam como "Fotos"
// e os ambientes podem ser informados em dados/extra/<CODIGO>.json → "ambientes".
import fs from 'node:fs';
import sharp from 'sharp';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

export const AMBIENTES = [
  'Fachada', 'Sala', 'Cozinha', 'Área gourmet', 'Quartos', 'Suítes', 'Banheiros',
  'Área de serviço', 'Área externa', 'Garagem', 'Escritório', 'Varanda', 'Área comum',
  'Área interna', 'Terreno', 'Área rural', 'Vista', 'Outros',
];

const Resposta = z.object({
  fotos: z.array(z.object({
    numero: z.number().int(),
    ambiente: z.enum(AMBIENTES),
    legenda: z.string(),
  })),
});

export async function classificarFotos(arquivos, contexto) {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  const client = new Anthropic();
  const resultado = {};
  // lotes de 20 fotos reduzidas (o suficiente para reconhecer o ambiente)
  for (let i = 0; i < arquivos.length; i += 20) {
    const lote = arquivos.slice(i, i + 20);
    const content = [];
    for (const [k, arq] of lote.entries()) {
      const jpg = await sharp(fs.readFileSync(arq)).resize({ width: 640, height: 640, fit: 'inside' }).jpeg({ quality: 70 }).toBuffer();
      content.push({ type: 'text', text: `Foto ${i + k + 1}:` });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpg.toString('base64') } });
    }
    content.push({ type: 'text', text:
      `Estas são fotos de um anúncio imobiliário (${contexto}). Para cada foto, diga o ambiente ` +
      `e escreva uma legenda curta em português (até 6 palavras, ex.: "Suíte master com sacada", "Piscina do condomínio"). ` +
      `Use "Suítes" para quartos com banheiro próprio visível ou quando o anúncio só tem suítes; "Área comum" para áreas do condomínio ` +
      `(piscina, academia, quadras, salão, portaria). Em imóveis comerciais (salas, lojas, barracões), use "Área interna" para o espaço de trabalho; em terrenos, "Terreno"; em fazendas, sítios e chácaras, "Área rural" para pastos, lavouras, represas e paisagens. Não invente o que não aparece na foto.` });
    try {
      const resp = await client.messages.parse({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: { effort: 'low', format: zodOutputFormat(Resposta) },
        messages: [{ role: 'user', content }],
      });
      if (resp.stop_reason === 'refusal' || !resp.parsed_output) { console.warn('  ⚠ classificação de fotos sem resposta; lote ignorado'); continue; }
      for (const f of resp.parsed_output.fotos) resultado[f.numero] = { ambiente: f.ambiente, legenda: f.legenda };
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) { console.warn('  ⚠ chave da Anthropic inválida; fotos sem classificação'); return null; }
      if (e instanceof Anthropic.APIError) { console.warn(`  ⚠ API do Claude (${e.status}): ${e.message}`); continue; }
      throw e;
    }
  }
  return resultado;
}
