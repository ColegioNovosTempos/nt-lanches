import { supabase } from '@/integrations/supabase/client';
import { adminSupabase } from '@/lib/adminSession';

const TERMINAL_KEY = 'nt-lanches:face-terminal';
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export type FaceTerminal = { token: string; expiresAt: string };
type EnrollmentStatus = { enrolled: boolean; expiresAt: string | null; token: string | null };

function isTerminal(value: unknown): value is FaceTerminal {
  return typeof value === 'object' && value !== null &&
    'token' in value && typeof value.token === 'string' && TOKEN_PATTERN.test(value.token) &&
    'expiresAt' in value && typeof value.expiresAt === 'string' && Number.isFinite(Date.parse(value.expiresAt));
}

function errorMessage(error: { code?: string; message: string }, fallback: string) {
  if (error.code === 'PGRST202') return new Error('O cadastro por link ainda precisa ser configurado no Supabase.');
  if (error.code === '42501') return new Error('Entre no painel administrativo para autorizar esta ação.');
  if (['P0002', '22023', '23505'].includes(error.code ?? '')) return new Error(error.message);
  return new Error(fallback);
}

export async function manageFaceEnrollment(
  employeeId: string,
  operation: 'status' | 'create' | 'revoke' | 'remove',
  signal?: AbortSignal,
): Promise<EnrollmentStatus> {
  const request = adminSupabase.rpc('face_manage_enrollment', { target_employee: employeeId, operation });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw errorMessage(error, 'Não foi possível consultar ou atualizar o cadastro remoto.');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Resposta inválida do cadastro remoto.');
  return {
    enrolled: data.enrolled === true,
    expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : null,
    token: typeof data.token === 'string' && TOKEN_PATTERN.test(data.token) ? data.token : null,
  };
}

export function enrollmentUrl(token: string) {
  const origin = import.meta.env.VITE_FACE_ENROLLMENT_ORIGIN || window.location.origin;
  const url = new URL('/cadastro-facial', origin);
  url.hash = new URLSearchParams({ convite: token }).toString();
  return url;
}

export function readInviteToken(hash: string) {
  const token = new URLSearchParams(hash.slice(1)).get('convite');
  return token && TOKEN_PATTERN.test(token) ? token : null;
}

export async function checkFaceInvite(token: string, signal: AbortSignal) {
  const { data, error } = await supabase.rpc('face_check_invite', { invite_token: token }).abortSignal(signal);
  if (error) throw errorMessage(error, 'Não foi possível verificar o link. Tente novamente.');
  return data === true;
}

export async function submitFaceEnrollment(token: string, samples: number[][]) {
  const { error } = await supabase.rpc('face_submit_enrollment_samples', {
    invite_token: token,
    samples,
  });
  if (error) throw errorMessage(error, 'Não foi possível salvar. Verifique a conexão e tente novamente.');
}

export function readFaceTerminal(): FaceTerminal | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(TERMINAL_KEY) ?? 'null');
    return isTerminal(stored) ? stored : null;
  } catch {
    return null;
  }
}

async function revokeFaceTerminal(token: string) {
  const { error } = await supabase.rpc('face_revoke_terminal', { terminal_token: token });
  if (error) throw errorMessage(error, 'Não foi possível desconectar este terminal. Tente novamente.');
}

export async function connectFaceTerminal() {
  const previous = readFaceTerminal();
  const { data, error } = await adminSupabase.rpc('face_create_terminal');
  if (error) throw errorMessage(error, 'Não foi possível ativar o reconhecimento remoto.');
  if (!isTerminal(data)) throw new Error('Resposta inválida ao ativar o terminal.');
  try {
    if (previous) await revokeFaceTerminal(previous.token);
    localStorage.setItem(TERMINAL_KEY, JSON.stringify(data));
  } catch {
    void revokeFaceTerminal(data.token).catch(() => undefined);
    throw new Error('Não foi possível salvar a ativação neste navegador.');
  }
  return data;
}

export async function disconnectFaceTerminal(terminal: FaceTerminal) {
  await revokeFaceTerminal(terminal.token);
  localStorage.removeItem(TERMINAL_KEY);
}

export async function findRemoteFace(terminal: FaceTerminal, descriptor: number[], signal: AbortSignal) {
  const { data, error } = await supabase.rpc('face_match_terminal', {
    terminal_token: terminal.token,
    probe: descriptor,
  }).abortSignal(signal);
  if (error?.code === '42501') throw new Error('Ativação remota vencida. Peça a um administrador para reativar este terminal.');
  if (error) throw errorMessage(error, 'Reconhecimento remoto indisponível. Confira a conexão ou use a entrada manual.');
  return data;
}
