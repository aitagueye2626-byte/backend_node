const { createConnection } = require("mysql2/promise");
async function main() {
  const conn = await createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "cours_alygne_user",
    password: "1234",
    database: "cours_alygne_auth"
  });
  await conn.execute("SET FOREIGN_KEY_CHECKS=0");
  await conn.execute("TRUNCATE TABLE courses");
  await conn.execute("SET FOREIGN_KEY_CHECKS=1");
  
  const teacherId = "b08e0d8c-f6b9-4b98-a693-fa4ca5f8f9f8";
  
  // Cours originaux (1, 2, 3)
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [1, teacherId, "Introduction à JavaScript", "Apprenez les bases de JavaScript moderne", "Dev", "published", new Date(), new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [2, teacherId, "Base de données SQL", "Maîtrisez les concepts SQL et PostgreSQL", "Data", "published", new Date(), new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [3, teacherId, "TypeScript avancé", "Alliez TypeScript et développement professionnel", "Dev", "draft", null, new Date(), new Date()]);
  
  // Nouveaux cours
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [4, teacherId, "React.js complet", "Maîtrisez React et le développement d interfaces modernes", "Dev", "published", new Date(), new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [5, teacherId, "Node.js avancé", "Programmation serveur avec Node.js et Express", "Dev", "published", new Date(), new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [6, teacherId, "Python pour la data", "Analyse de données et Python avancé", "Data", "published", new Date(), new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [7, teacherId, "TypeScript basics", "Introduction à TypeScript pour les débutants", "Dev", "draft", null, new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [8, teacherId, "SQL practice", "Exercices pratiques SQL et bases de données", "Data", "draft", null, new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [9, teacherId, "Cours complet sur Git", "Maîtrisez Git et GitHub pour le versionnement", "Dev", "published", new Date(), new Date(), new Date()]);
  await conn.execute("INSERT INTO courses (id, teacher_id, title, description, category, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [10, teacherId, "UX UI design", "Conception d'interfaces utilisateur et d'expériences", "Other", "published", new Date(), new Date(), new Date()]);
  
  console.log("Cours insérés avec succès");
  await conn.end();
}
main().catch(console.error);