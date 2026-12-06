import { InvokeCommand, type LambdaClient } from '@aws-sdk/client-lambda';
import type { PostCompetition, EvaluationResult } from '../post-competition.js';

async function invoke<T>(client: LambdaClient, functionName: string, payload: unknown): Promise<T> {
  const response = await client.send(new InvokeCommand({
    FunctionName: functionName,
    InvocationType: 'RequestResponse',
    Payload: Buffer.from(JSON.stringify(payload)),
  }));
  const text = response.Payload ? Buffer.from(response.Payload).toString('utf8') : '';
  if (response.FunctionError) throw new Error(`Lambda ${functionName} falhou (${response.FunctionError}): ${text.slice(0, 500)}`);
  return JSON.parse(text) as T;
}

/**
 * Chama a Lambda de fim de competição (conquistas e eventos). Se a chamada falhar, usa a implementação
 * local: gravar a competição nunca depende da Lambda estar no ar.
 */
export function lambdaPostCompetition(client: LambdaClient, functionName: string, fallback: PostCompetition): PostCompetition {
  return {
    async evaluate(userId, now) {
      try {
        return await invoke<EvaluationResult>(client, functionName, { userId, now });
      } catch (error) {
        console.error('[lambda] conquistas falhou, rodando local:', error);
        return fallback.evaluate(userId, now);
      }
    },
  };
}
