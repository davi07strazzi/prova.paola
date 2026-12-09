import * as SQLite from 'expo-sqlite';

let db;

export const initDB = async () => {
  db = await SQLite.openDatabaseAsync('notas_voz.db');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS audios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      categoria TEXT NOT NULL,
      caminho_arquivo TEXT NOT NULL,
      data TEXT NOT NULL
    );
  `);
};

// CREATE
export const adicionarAudio = async (titulo, categoria, caminho_arquivo, data) => {
  const result = await db.runAsync(
    'INSERT INTO audios (titulo, categoria, caminho_arquivo, data) VALUES (?, ?, ?, ?);',
    [titulo, categoria, caminho_arquivo, data]
  );
  return result.lastInsertRowId;
};

// READ
export const listarAudios = async () => {
  return await db.getAllAsync('SELECT * FROM audios ORDER BY id DESC;');
};

// UPDATE
export const atualizarTituloAudio = async (id, novoTitulo) => {
  await db.runAsync('UPDATE audios SET titulo = ? WHERE id = ?;', [novoTitulo, id]);
};

// DELETE
export const excluirAudio = async (id) => {
  await db.runAsync('DELETE FROM audios WHERE id = ?;', [id]);
};
