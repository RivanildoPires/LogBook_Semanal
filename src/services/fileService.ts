import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { AppError } from '@/types/errors';

const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

export async function shareTextFile(name: string, content: string, mimeType: string, dialogTitle: string) {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      throw new AppError('O compartilhamento de arquivos não está disponível neste dispositivo.');
    }
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    await file.write(content);
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle, UTI: mimeType === 'application/json' ? 'public.json' : 'public.comma-separated-values-text' });
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error('[fileService] shareTextFile', error);
    throw new AppError('Não foi possível gerar o arquivo.', error);
  }
}

export async function pickTextFile(): Promise<{ name: string; text: string } | null> {
  try {
    const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
    if (picked.canceled) return null;
    const file = picked.result;
    if (file.size > MAX_IMPORT_BYTES) {
      throw new AppError('Arquivo grande demais para ser um backup do Logbook.');
    }
    return { name: file.name, text: await file.text() };
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error('[fileService] pickTextFile', error);
    throw new AppError('Não foi possível ler o arquivo selecionado.', error);
  }
}

export async function saveSafetyCopy(name: string, content: string): Promise<string> {
  try {
    const dir = new Directory(Paths.document, 'backups');
    if (!dir.exists) dir.create({ intermediates: true });
    const file = new File(dir, name);
    file.create({ overwrite: true });
    await file.write(content);
    return file.uri;
  } catch (error) {
    console.error('[fileService] saveSafetyCopy', error);
    throw new AppError('Não foi possível criar a cópia de segurança. A restauração foi cancelada.', error);
  }
}

export function listSafetyCopies(): { name: string; uri: string }[] {
  try {
    const dir = new Directory(Paths.document, 'backups');
    if (!dir.exists) return [];
    return dir
      .list()
      .filter((e): e is File => e instanceof File && e.name.endsWith('.json'))
      .map((f) => ({ name: f.name, uri: f.uri }))
      .sort((a, b) => b.name.localeCompare(a.name));
  } catch (error) {
    console.error('[fileService] listSafetyCopies', error);
    return [];
  }
}

export async function readFileText(uri: string): Promise<string> {
  try {
    return await new File(uri).text();
  } catch (error) {
    console.error('[fileService] readFileText', error);
    throw new AppError('Não foi possível ler a cópia de segurança.', error);
  }
}
