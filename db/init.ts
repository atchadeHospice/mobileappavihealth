import { type SQLiteDatabase } from 'expo-sqlite';

/**
 * Initialise le schéma de la base de données SQLite.
 * Toute la migration est dans UNE SEULE transaction exclusive pour éviter "database is locked".
 */
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  const DATABASE_VERSION = 26;

  // PRAGMA ne peut pas être dans une transaction — on les exécute avant
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version') ?? { user_version: 0 };
  const currentDbVersion = row.user_version;

  console.log(`[DB] Version actuelle: ${currentDbVersion}, Cible: ${DATABASE_VERSION}`);

  if (currentDbVersion >= DATABASE_VERSION) {
    console.log('[DB] Déjà à jour.');
    return;
  }

  console.log('[DB] Migration démarrée dans une transaction exclusive...');

  // UNE SEULE transaction atomique → pas de "database is locked"
  await db.withExclusiveTransactionAsync(async (txn) => {

    // ─────────────────────────────────────────
    // 1. DROP de toutes les tables
    // ─────────────────────────────────────────
    await txn.execAsync(`
      DROP TABLE IF EXISTS disease_advice;
      DROP TABLE IF EXISTS disease_treatments;
      DROP TABLE IF EXISTS disease_symptoms;
      DROP TABLE IF EXISTS prophylaxis_schedule;
      DROP TABLE IF EXISTS diseases;
      DROP TABLE IF EXISTS feed_formulas;
      DROP TABLE IF EXISTS medications;
      DROP TABLE IF EXISTS ai_scans;
      DROP TABLE IF EXISTS incubation_adjustments;
      DROP TABLE IF EXISTS incubations;
      DROP TABLE IF EXISTS notifications;
      DROP TABLE IF EXISTS expenses;
      DROP TABLE IF EXISTS sales;
      DROP TABLE IF EXISTS mortality;
      DROP TABLE IF EXISTS egg_production;
      DROP TABLE IF EXISTS batches;
      DROP TABLE IF EXISTS settings;
      DROP TABLE IF EXISTS breeds;
      DROP TABLE IF EXISTS subscriptions;
      DROP TABLE IF EXISTS sync_metadata;
      DROP TABLE IF EXISTS suppliers;
      DROP TABLE IF EXISTS employees;
      DROP TABLE IF EXISTS team;
      DROP TABLE IF EXISTS tasks;
      DROP TABLE IF EXISTS users;
    `);

    // ─────────────────────────────────────────
    // 2. CRÉATION DES TABLES (schéma camelCase)
    // ─────────────────────────────────────────
    await txn.execAsync(`
      CREATE TABLE sync_metadata (
        userId TEXT PRIMARY KEY,
        lastSyncedAt INTEGER
      );

      CREATE TABLE breeds (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'Poulet',
        characteristics TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(name, type),
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId TEXT UNIQUE,
        ownerId TEXT,
        name TEXT,
        email TEXT UNIQUE,
        password TEXT,
        bio TEXT,
        gender TEXT,
        birthday INTEGER,
        image TEXT,
        emailVerificationTime REAL,
        phoneVerificationTime REAL,
        isAnonymous INTEGER DEFAULT 0,
        githubId INTEGER,
        role TEXT,
        teamRoleId TEXT,
        provider TEXT DEFAULT 'email',
        subscriptionType TEXT DEFAULT 'freemium',
        lotLimit INTEGER DEFAULT 5,
        scanLimit INTEGER DEFAULT 1,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE team (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        ownerId TEXT NOT NULL,
        memberId TEXT NOT NULL,
        role TEXT DEFAULT 'member',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (ownerId) REFERENCES users (userId),
        FOREIGN KEY (memberId) REFERENCES users (userId)
      );

      CREATE TABLE settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        currency TEXT DEFAULT 'F',
        lastSync DATETIME,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        breedId TEXT,
        title TEXT NOT NULL,
        startDate DATE NOT NULL,
        initialQuantity INTEGER NOT NULL,
        currentQuantity INTEGER NOT NULL,
        initialAge INTEGER DEFAULT 0,
        status TEXT DEFAULT 'active',
        lastUpdated DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE egg_production (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        batchId TEXT,
        date DATE NOT NULL,
        quantity INTEGER NOT NULL,
        rejectedQuantity INTEGER DEFAULT 0,
        feedConsumption REAL DEFAULT 0,
        observations TEXT,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE mortality (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        batchId TEXT,
        date DATE NOT NULL,
        quantity INTEGER NOT NULL,
        cause TEXT,
        reason TEXT,
        observations TEXT,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        batchId TEXT,
        date DATE NOT NULL,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        customer TEXT,
        contact TEXT,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE incubations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        batchId TEXT,
        startDate DATE NOT NULL,
        durationDays INTEGER DEFAULT 21,
        eggQuantity INTEGER NOT NULL,
        incubatorId TEXT,
        status TEXT DEFAULT 'active',
        targetTemp REAL,
        targetHumidity REAL,
        hatchedQuantity INTEGER,
        hatchDate DATE,
        observations TEXT,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        isRead INTEGER DEFAULT 0,
        scheduledAt DATETIME,
        frequency TEXT DEFAULT 'once',
        status TEXT DEFAULT 'pending',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        batchId TEXT,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        amount REAL NOT NULL,
        date DATE NOT NULL,
        observations TEXT,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE incubation_adjustments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        incubationId TEXT NOT NULL,
        date DATE NOT NULL,
        temperature REAL,
        humidity REAL,
        rotationCount INTEGER,
        ventilationStatus TEXT,
        notes TEXT
      );

      CREATE TABLE ai_scans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        batchId TEXT,
        diseaseLabel TEXT NOT NULL,
        confidence REAL,
        imageUri TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT,
        status TEXT,
        plan TEXT,
        amount REAL,
        currency TEXT,
        pulseId TEXT,
        rawData TEXT,
        createdAt INTEGER,
        dateTimeExpiration INTEGER,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE medications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        subtitle TEXT,
        category TEXT,
        type TEXT DEFAULT 'vitamin',
        icon TEXT DEFAULT 'pill',
        stock INTEGER DEFAULT 1,
        dosage TEXT,
        duration TEXT,
        mode TEXT,
        instructions TEXT,
        targetDisease TEXT,
        ageRecommendation TEXT,
        advice TEXT,
        imageUrl TEXT
      );

      CREATE TABLE feed_formulas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        stage TEXT NOT NULL,
        description TEXT,
        proteinPct REAL,
        calciumPct REAL,
        energyKcal REAL,
        ingredients TEXT,
        active INTEGER DEFAULT 1
      );

      CREATE TABLE diseases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        scientificName TEXT,
        category TEXT,
        risk TEXT,
        riskColor TEXT,
        curable INTEGER DEFAULT 1,
        contagion TEXT,
        incubation TEXT,
        cureRate TEXT,
        characteristics TEXT,
        imageUrl TEXT,
        tags TEXT
      );

      CREATE TABLE disease_symptoms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        diseaseSlug TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        FOREIGN KEY (diseaseSlug) REFERENCES diseases (slug)
      );

      CREATE TABLE disease_treatments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        diseaseSlug TEXT NOT NULL,
        treatmentType TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        dosage TEXT,
        medicationSlug TEXT,
        stock INTEGER DEFAULT 1,
        FOREIGN KEY (diseaseSlug) REFERENCES diseases (slug)
      );

      CREATE TABLE prophylaxis_schedule (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dayLabel TEXT NOT NULL,
        sortOrder INTEGER NOT NULL,
        operation TEXT NOT NULL,
        product TEXT,
        mode TEXT,
        type TEXT,
        isVaccine INTEGER DEFAULT 0,
        medicationSlug TEXT
      );

      CREATE TABLE disease_advice (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        diseaseSlug TEXT NOT NULL,
        advice TEXT NOT NULL,
        sortOrder INTEGER NOT NULL,
        FOREIGN KEY (diseaseSlug) REFERENCES diseases (slug)
      );

      CREATE TABLE suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        service TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        notes TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );

      CREATE TABLE employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        phone TEXT,
        notes TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (userId)
      );
      
      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        convexId TEXT UNIQUE,
        userId TEXT NOT NULL,
        creatorId TEXT NOT NULL,
        assigneeId TEXT NOT NULL,
        batchId TEXT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        observations TEXT,
        createdAt INTEGER NOT NULL,
        FOREIGN KEY (userId) REFERENCES users (userId),
        FOREIGN KEY (creatorId) REFERENCES users (userId),
        FOREIGN KEY (assigneeId) REFERENCES users (userId)
      );
    `);

    // ─────────────────────────────────────────
    // 3. SEEDING
    // ─────────────────────────────────────────

    // Races
    await txn.execAsync(`
      INSERT INTO breeds (id, name, type, characteristics, userId) VALUES
      (1, 'Goliath',           'Poulet de chair',         'Race à croissance rapide, bonne conformation.', NULL),
      (2, 'Viking',            'Poulet de chair',         'Robuste, adapté aux conditions tropicales.', NULL),
      (3, 'Cobb 500',          'Poulet de chair',         'Croissance très rapide, faible ICB.', NULL),
      (4, 'Ross 308',          'Poulet de chair',         'Standard international de la chair.', NULL),
      (5, 'Sasso',             'Poulet de chair',         'Race rustique, chair goûteuse.', NULL),
      (6, 'Kuroiler',          'Poulet de chair',         'Race mixte (chair et œufs), très rustique.', NULL),
      (7, 'Noiler',            'Poulet de chair',         'Race performante adaptée à l''élevage villageois.', NULL),
      (8, 'Poulet du Faso',    'Poulet de chair',         'Race locale de chair performante (Burkina Faso).', NULL),
      (9, 'ISA Brown',         'Pondeuse',                'Excellente pondeuse, 300+ œufs/an.', NULL),
      (10, 'Lohmann Brown',    'Pondeuse',                'Pondeuse rousse robuste et productive.', NULL),
      (11, 'Hy-Line Brown',    'Pondeuse',                'Pondeuse efficace avec une excellente persistance.', NULL),
      (12, 'Leghorn',          'Pondeuse',                'Pondeuse blanche méditerranéenne très productive.', NULL),
      (13, 'Local amélioré',   'Poulet local',            'Sujet local sélectionné pour de meilleures performances.', NULL),
      (14, 'Cou nu',           'Poulet local',            'Race rustique avec le cou dépourvu de plumes.', NULL),
      (15, 'Coquelet',         'Poulet traditionnel',    'Jeune coq de race traditionnelle.', NULL),
      (16, 'Bleu d''Hollande',  'Poulet traditionnel',    'Race traditionnelle à plumage gris bleuté.', NULL),
      (17, 'Autre / Inconnu',  'Autre / Inconnu',         'À utiliser si la race n''est pas listée.', NULL);
    `);

    // Médicaments
    await txn.execAsync(`
      INSERT INTO medications (id, slug, name, subtitle, category, type, icon, stock, dosage, duration, mode, instructions, targetDisease, ageRecommendation, advice, imageUrl) VALUES
      (1,  'hb1-vaccine',      'Hitchner B1 (HB1)',       'Vaccin Newcastle + Bronchite',                 'Vaccins',           'vaccine',      'syringe',  1, '1 dose / 10 L eau',      '1 jour',           'Eau de boisson',    'À administrer tôt le matin. Couper l''eau 2h avant la vaccination.',                                   'Newcastle, Bronchite', 'J3, J24, J140',          'Garder au frais (2-8°C).',         'hb1.jpg'),
      (2,  'gumboro-vaccine',  'Gumboro (IBD)',            'Vaccin contre la bursite',                     'Vaccins',           'vaccine',      'syringe',  1, '1 dose / oiseau',        '1 jour',           'Eau de boisson',    'Vaccination impérative à J7, rappel à J14 et J21.',                                                    'Gumboro',              'J7, J14, J21',           'Éviter le stress thermique.',       'gumboro_v.jpg'),
      (3,  'lasota-vaccine',   'La Sota',                  'Vaccin Newcastle (souche forte)',               'Vaccins',           'vaccine',      'syringe',  1, '1 dose / oiseau',        '1 jour',           'Eau ou Spray',      'Utilisé pour les rappels de Newcastle. Plus agressif que le HB1.',                                    'Newcastle',            'J24, J40, J140',         'Appliquer par temps frais.',        'lasota.jpg'),
      (4,  'alfaceryl',        'Alfaceryl',                'Antibiotique polyvalent',                       'Antibiotiques',     'antibiotic',   'flask',    1, '1g / 2 Litres d''eau',   '3-5 jours',        'Eau de boisson',    'Utilisé contre le Coryza, les CRD et les infections bactériennes.',                                    'Coryza, Stress, CRD', 'Tout âge',               'Respecter la durée du traitement.', 'alfaceryl.webp'),
      (5,  'amprolium',        'Amprolium 20%',            'Anti-coccidien cure',                           'Anti-parasitaires', 'antiparasite', 'flask',    1, '1g / Litre d''eau',      '5-7 jours',        'Eau de boisson',    'Traitement curatif de la coccidiose. Ne pas utiliser de vitamines B1 pendant le traitement.',          'Coccidiose',           '0-8 semaines',           'Action rapide sur les oocystes.',   'amprolium.webp'),
      (6,  'anti-cox',         'Anti-Cox',                 'Anti-coccidien preventif',                      'Anti-parasitaires', 'antiparasite', 'flask',    1, '1 ml / Litre d''eau',    '2 jours/semaine',  'Eau de boisson',    'Utilisé en prévention de la coccidiose chez les sujets plus âgés.',                                   'Coccidiose',           'Après 6 semaines',       'Changer la litière après.',         'anticox.jpg'),
      (7,  'amin-total',       'Amin''Total',               'Complexe vitaminé & Acides aminés',            'Vitamines',         'vitamin',      'pill',     1, '1g / 5 Litres d''eau',   '3-5 jours',        'Eau de boisson',    'Indispensable après un vaccin, une maladie ou un stress thermique.',                                   'Relance de ponte, Stress', 'Tout âge',          'Eau de boisson uniquement.',        'amintotal.webp'),
      (8,  'hepaturyl',        'Hepaturyl',                'Hépato-protecteur & Diurétique',                'Suppléments',       'vitamin',      'droplets', 1, '1 ml / Litre d''eau',    '3-5 jours',        'Eau de boisson',    'Aide à détoxifier le foie après des traitements antibiotiques lourds.',                                'Intoxication, Fatigue', 'Post-traitement',        'Améliore la digestion.',            'hepaturyl.jpg'),
      (9,  'olivitasol',       'Olivitasol',               'Polyvitamines concentrées',                     'Vitamines',         'vitamin',      'pill',     1, '1 ml / 5 Litres d''eau', '3 jours',          'Eau de boisson',    'Soutien rapide lors des phases de croissance intense.',                                                'Croissance rapide',    'Poussins',               'Très concentré.',                   'olivitasol.jpg'),
      (10, 'vitaperformance',  'Vita Performance',         'Relance de ponte',                              'Vitamines',         'vitamin',      'pill',     1, '1 CC / 10 L d''eau',     '5 jours / mois',   'Eau de boisson',    'Optimise le taux de ponte et la qualité de la coquille.',                                              'Baisse de ponte',      'Pondeuses',              'Appliquer le matin.',               'vitaperf.jpg'),
      (11, 'variole-vaccine',  'Vaccin Variole',           'Variole Aviaire (Fowlpox)',                     'Vaccins',           'vaccine',      'syringe',  1, '1 dose / oiseau',        'J56',              'Transfixion (aile)', 'Application par scarification de la membrane de l''aile.',                                            'Variole',              'J56',                    'Vérifier la prise à 7 jours.',      'variole_v.jpg'),
      (12, 'oxy-50',           'Oxy 50%',                  'Oxytétracycline concentrée',                    'Antibiotiques',     'antibiotic',   'flask',    1, '1 CC / 10 L d''eau',     '3-5 jours',        'Eau de boisson',    'Antibiotique large spectre pour infections respiratoires et digestives.',                               'Coryza, Salmonellose', 'Tout âge',               'Eau fraîche requise.',              'oxy50.jpg'),
      (13, 'desinfectant-d4',  'Désinfectant D4',          'Hygiène et Biosécurité',                        'Désinfectants',     'disinfectant', 'flask',    1, '100 ml / 10 L eau',      'Régulier',         'Pulvérisation',     'Désinfection des bâtiments, matériel et pédiluves.',                                                  'Germes, Virus, Bactéries', 'Pré-arrivée / En cours', 'Nocif si ingéré pur.',           'd4.jpg'),
      (14, 'leva',             'Leva (Lévamisole)',        'Vermifuge large spectre',                       'Anti-parasitaires', 'antiparasite', 'flask',    1, '1 CC / 2 L d''eau',      '1 jour',           'Eau de boisson',    'Élimine les vers internes (ascaris, hétérakis).',                                                     'Vers intestinaux',     'J31, Rappels mensuels',  'Ne pas doubler la dose.',           'leva.jpg');
    `);

    // Formules alimentaires
    await txn.execAsync(`
      INSERT INTO feed_formulas (id, slug, name, stage, description, proteinPct, calciumPct, energyKcal, ingredients, active) VALUES
      (1, 'demarrage-goliath',  'Formule Démarrage Goliath',            'Démarrage', 'Formule haute-protéine pour poussins de 0 à 4 semaines.', 21.43, 0.97, 2901.13,
       '[{"item":"Maïs","qty":"50,00 kg"},{"item":"Son de riz","qty":"13,50 kg"},{"item":"Tourteau de soja","qty":"30,00 kg"},{"item":"Coquille d''huître","qty":"1,50 kg"},{"item":"Concentré 5%","qty":"5,00 kg","highlight":true}]', 1),
      (2, 'croissance-goliath', 'Formule Croissance/Finition Goliath',   'Croissance','Formule équilibrée pour la phase de croissance et finition (4 à 8 semaines).', 16.02, 0.99, 2875.79,
       '[{"item":"Maïs","qty":"57,50 kg"},{"item":"Son de riz","qty":"23,00 kg"},{"item":"Tourteau de soja","qty":"17,00 kg"},{"item":"Coquille d''huître","qty":"2,50 kg","highlight":true}]', 1),
      (3, 'pondeuse-goliath',   'Formule Pondeuse Haut Calcium Goliath', 'Pondeuse',  'Formule riche en calcium pour pondeuses en production.', 17.68, 3.45, 2744.18,
       '[{"item":"Maïs","qty":"52,50 kg"},{"item":"Son de riz","qty":"13,00 kg"},{"item":"Tourteau de soja","qty":"25,00 kg"},{"item":"Coquille d''huître","qty":"9,50 kg","highlight":true}]', 1);
    `);

    // Maladies
    await txn.execAsync(`
      INSERT INTO diseases (id, slug, name, scientificName, category, risk, riskColor, curable, contagion, incubation, cureRate, characteristics, imageUrl, tags) VALUES
      (1,  'newcastle',    'Maladie de Newcastle',    'Avian Paramyxovirus 1 (PMV-1)',    'Viral',       'EXTRÊME', '#EF4444', 0, 'Critique', '2–15j',   '15%',  'Infection virale hautement contagieuse causée par le Paramyxovirus. Provoque une mortalité massive en quelques jours. Fientes vertes, paralysie, écoulements nasaux, éternuements. Pas de traitement curatif.',  'new_castle.webp',           'Viral,Respiratoire,Neurologique,Incurable'),
      (2,  'coccidiose',   'Coccidiose Aviaire',       'Eimeria spp.',                     'Parasitaire', 'ÉLEVÉ',   '#F97316', 1, 'Extrême',  '4–7j',    '90%',  'Maladie parasitaire intestinale causée par des protozoaires Eimeria. Diarrhées sanguinolentes, fientes couleur café, plumes hérissées, léthargie. Traitement efficace avec Amprolium ou Anti-Cox.',            'coccidiose.webp',           'Parasitaire,Curable,Digestif'),
      (3,  'gumboro',      'Maladie de Gumboro',       'Birnaviridae (IBDV)',              'Viral',       'ÉLEVÉ',   '#F97316', 1, 'Élevé',    '2–3j',    '60%',  'Maladie virale immunosuppressive des jeunes poulets. Détruit la bourse de Fabricius. Touche principalement les 3-6 semaines. Protocole vaccinal 3 doses (J7, J14, J21) indispensable.',                             'gumboro.webp',              'Viral,Curable,Immunitaire'),
      (4,  'variole',      'Variole Aviaire',           'Avipoxvirus (Fowlpox)',            'Viral',       'MOYEN',   '#F59E0B', 1, 'Moyen',    '4–14j',   '80%',  'Maladie virale causée par un Avipoxvirus. Boutons sur la crête, le bec, les paupières. Forme cutanée ou diphtérique. Vaccination à J56 par transfixion à l''aile.',                                           'variole.jpg',               'Viral,Curable,Cutané'),
      (5,  'bronchite',    'Bronchite Infectieuse',     'Infectious Bronchitis Virus (IBV)','Viral',       'ÉLEVÉ',   '#F97316', 0, 'Élevé',    '1–4j',    '30%',  'Maladie virale respiratoire très contagieuse (coronavirus aviaire). Affecte voies respiratoires et reins. Chez pondeuses : chute brutale de ponte, œufs déformés.',                                               'brochite.webp',             'Viral,Respiratoire,Incurable'),
      (6,  'coriza',       'Coryza Infectieux',         'Avibacterium paragallinarum',     'Bactérien',   'MOYEN',   '#F59E0B', 1, 'Moyen',    '1–3j',    '85%',  'Maladie bactérienne respiratoire aiguë. Écoulements nasaux nauséabonds, gonflement facial, éternuements. Traitement antibiotique efficace.',                                                                          'coriza.jpg',                'Bactérien,Curable,Respiratoire'),
      (7,  'marek',        'Maladie de Marek',          'Marek''s disease virus (MDV)',     'Viral',       'EXTRÊME', '#EF4444', 0, 'Élevée',   '3-4 sem', '5%',   'Infection virale hautement contagieuse causant des tumeurs et des paralysies. Une patte tendue vers l''avant et l''autre vers l''arrière. Aucun traitement curatif, vaccination J1 indispensable.',                  'marek.webp',                'Viral,Incurable,Neurologique'),
      (8,  'ia',           'Influenza Aviaire (IA)',     'Avian Influenza Virus',            'Viral',       'EXTRÊME', '#EF4444', 0, 'Critique',  '3–5j',    '10%',  'Maladie virale hautement pathogène. Mort subite, prostration, crête bleue, chute de ponte. Déclaration obligatoire. Mesures de biosécurité extrêmes requises.',                                                   'influenza_aviaire.webp',    'Viral,Critique,Incurable,Respiratoire'),
      (9,  'salmonellose', 'Salmonellose',               'Salmonella enterica',              'Bactérien',   'ÉLEVÉ',   '#F97316', 1, 'Élevée',   '6-72h',   '85%',  'Infection bactérienne affectant le tube digestif. Risque important pour la santé humaine via les oeufs. Diarrhées, retard de croissance, mortalité chez les jeunes.',                                              'salmonellose.jpg',          'Bactérien,Curable,Digestif,Zoonose'),
      (10, 'colibacillose','Colibacillose',              'Escherichia coli',                 'Bactérien',   'MOYEN',   '#F59E0B', 1, 'Moyen',    '1–3j',    '90%',  'Infection bactérienne omniprésente. Se manifeste souvent à la suite d''un stress ou d''une autre maladie. Septicémie, problèmes respiratoires.',                                                               'colibacilloses.webp',       'Bactérien,Curable,Respiratoire'),
      (11, 'pou-rouge',    'Pou Rouge',                  'Dermanyssus gallinae',             'Parasitaire', 'MOYEN',   '#F59E0B', 1, 'Moyen',    'N/A',     '95%',  'Parasite externe nocturne se nourrissant de sang. Cause anémie, stress intense, baisse de ponte. Traitement de l''environnement indispensable.',                                                               'pou_rouge.jpg',             'Parasitaire,Curable,Cutané'),
      (12, 'lti',          'Laryngotrachéite',           'Infectious Laryngotracheitis',     'Viral',       'ÉLEVÉ',   '#F97316', 0, 'Élevé',    '4–12j',   '20%',  'Maladie respiratoire virale aiguë. Caractérisée par une détresse respiratoire sévère et l''expectoration de mucus sanglant. Très contagieuse par contact direct.',                                                'laryngotracheite.jpg',      'Viral,Respiratoire,Incurable');
    `);

    // Symptômes
    await txn.execAsync(`
      INSERT INTO disease_symptoms (id, diseaseSlug, title, description) VALUES
      (1,  'newcastle',     'Fientes vertes',              'Déjections de couleur verdâtre caractéristiques de l''infection par le PMV-1.'),
      (2,  'newcastle',     'Paralysie & signes nerveux',  'Torsion du cou (torticolis), paralysie des pattes et des ailes, tremblements.'),
      (3,  'newcastle',     'Détresse respiratoire',       'Éternuements, écoulements nasaux, halètement et râles respiratoires audibles.'),
      (4,  'newcastle',     'Amaigrissement rapide',       'Perte de poids brutale en 2 à 3 jours, chute de ponte et mortalité élevée.'),
      (5,  'coccidiose',    'Diarrhée sanguinolente',      'Fientes liquides contenant des traces de sang ou de mucus rosé.'),
      (6,  'coccidiose',    'Fientes couleur café',        'Déjections brunâtres ou noirâtres typiques de la coccidiose digestive.'),
      (7,  'coccidiose',    'Plumes hérissées',            'Oiseaux prostrés, ailes tombantes, plumes ébouriffées et yeux mi-clos.'),
      (8,  'coccidiose',    'Baisse de consommation',      'Réduction marquée de l''appétit et de la soif, entraînant un retard de croissance.'),
      (9,  'gumboro',       'Diarrhée blanchâtre',         'Selles aqueuses et blanchâtres, souillant le plumage autour du cloaque.'),
      (10, 'gumboro',       'Abattement soudain',          'Prostration rapide et dépression profonde du troupeau en 24–48h.'),
      (11, 'gumboro',       'Picage au cloaque',           'Les oiseaux se piquent mutuellement la région cloacale — signe caractéristique.'),
      (12, 'gumboro',       'Tremblements & frissons',     'Frissons, tremblements musculaires et difficultés à se déplacer.'),
      (13, 'variole',       'Boutons sur la crête et le bec', 'Lésions cutanées croûteuses sur la crête, le barbillon et le bec.'),
      (14, 'variole',       'Gonflement des paupières',    'Œdème et lésions autour des yeux pouvant causer une cécité temporaire.'),
      (15, 'variole',       'Difficultés à manger',        'Les lésions buccales perturbent la prise alimentaire et la consommation d''eau.'),
      (16, 'variole',       'Forme diphtérique',           'Lésions dans la gorge et la trachée pouvant entraîner une détresse respiratoire sévère.'),
      (17, 'bronchite',     'Détresse respiratoire',       'Toux, éternuements, râles et gémissements respiratoires caractéristiques.'),
      (18, 'bronchite',     'Écoulements nasaux',          'Sécrétions muqueuses transparentes ou jaunâtres autour des narines.'),
      (19, 'bronchite',     'Chute de ponte',              'Chez les pondeuses : réduction brutale du taux de ponte et œufs à coquille molle.'),
      (20, 'bronchite',     'Mortalité élevée',            'Chez les jeunes poussins, la mortalité peut atteindre 25 à 30% sans traitement.'),
      (21, 'coriza',        'Écoulements nasaux féetides',  'Sécrétions mucopurulentes nauséabondes autour des narines.'),
      (22, 'coriza',        'Gonflement facial',           'Œdème des sinus infraorbitaires donnant un aspect bouffi au visage.'),
      (23, 'coriza',        'Éternuements fréquents',      'Éternuements répétés avec projections de mucus dans tout le bâtiment.'),
      (24, 'coriza',        'Baisse de production',        'Perte d''appétit, retard de croissance et chute de ponte chez les adultes.'),
      (25, 'marek',         'Paralysie asymétrique',       'Une patte tendue vers l''avant et l''autre vers l''arrière, ou une aile tombante.'),
      (26, 'marek',         'Iris déformé',                'L''iris devient grisâtre et la pupille prend une forme irrégulière.'),
      (27, 'marek',         'Tumeurs visibles',            'Présence de nodules ou tumeurs sur les organes internes lors de l''autopsie.'),
      (28, 'ia',            'Mort subite',                 'Nombreux oiseaux trouvés morts sans symptômes préalables dans le lot.'),
      (29, 'salmonellose',  'Diarrhée fétide',             'Diarrhée aqueuse, souvent verdâtre ou jaunâtre, avec une odeur forte.'),
      (30, 'salmonellose',  'Abattement général',          'Oiseaux faibles, immobiles, avec les yeux fermés.'),
      (31, 'colibacillose', 'Respiration difficile',       'Râles et toux dus à l''inflammation des membranes respiratoires.');
    `);

    // Calendrier prophylaxie
    await txn.execAsync(`
      INSERT INTO prophylaxis_schedule (id, dayLabel, sortOrder, operation, product, mode, type, isVaccine, medicationSlug) VALUES
      (1,  'Avant arrivée',       0,  'Désinfection du local',              'Détergent, Virunet, Vectocide',  'Lavage + pulvérisation', 'disinfectant', 0, 'desinfectant-d4'),
      (2,  'J1 à J5',             1,  'Anti-stress & démarrage',            'Hepaturyl + Olivitasol',         'Eau de boisson',         'vitamin',      0, 'hepaturyl'),
      (3,  'J3',                  2,  'Newcastle + Bronchite Infectieuse',  'Hitchner B1 IN/BI + ITA NEW',    'Eau 10L + ½ dose SC',    'vaccine',      1, 'hb1-vaccine'),
      (4,  'J5 à J6',             3,  'Vitamines post-vaccin',              'Amin''Total ou équivalent',      'Eau de boisson',         'vitamin',      0, 'amin-total'),
      (5,  'J7',                  4,  'Vaccination Gumboro',                'Gumboro (souche simple)',        'Eau de boisson',         'vaccine',      1, 'gumboro-vaccine'),
      (6,  'J10 à J11',           5,  'Vitamines',                          'Amin''Total ou équivalent',      'Eau de boisson',         'vitamin',      0, 'amin-total'),
      (7,  'J14',                 6,  'Rappel Gumboro',                     'Gumboro (souche intermédiaire)','Eau de boisson',         'vaccine',      1, 'gumboro-vaccine'),
      (8,  'J15 à J19',           7,  'Anti-coccidien (poussins)',          'Amprolium',                     'Eau de boisson',         'antiparasite', 0, 'amprolium'),
      (9,  'J20',                 8,  'Vitamines',                          'Amin''Total ou équivalent',      'Eau de boisson',         'vitamin',      0, 'amin-total'),
      (10, 'J21',                 9,  'Rappel Gumboro 2',                   'Gumboro (souche intermédiaire)','Eau de boisson',         'vaccine',      1, 'gumboro-vaccine'),
      (11, 'J22 à J23',           10, 'Antibio + Vitamine',                 'Alfaceryl ou équivalent',       'Eau de boisson',         'antibiotic',   0, 'alfaceryl'),
      (12, 'J24',                 11, 'Rappel Newcastle',                   'Newcastle (souche LaSota)',      'Eau de boisson',         'vaccine',      1, 'lasota-vaccine'),
      (13, 'J25 à J27',           12, 'Vitamines post-vaccin',              'Amin''Total ou équivalent',      'Eau de boisson',         'vitamin',      0, 'amin-total'),
      (14, 'J28',                 13, 'Bronchite Infectieuse (rappel)',      'Vaccin Bronchite Infectieuse',  'Eau de boisson',         'vaccine',      1, 'hb1-vaccine'),
      (15, 'J31',                 14, 'Déparasitage (1er)',                 'Leva (Lévamisole)',              'Eau de boisson',         'antiparasite', 0, 'leva'),
      (16, 'J38 à J39',           15, 'Vitamines',                          'Amin''Total ou équivalent',      'Eau de boisson',         'vitamin',      0, 'amin-total'),
      (17, 'J40',                 16, 'Rappel Newcastle',                   'Newcastle Injectable ou Buvable','Eau ou Injection ½ dose','vaccine',      1, 'lasota-vaccine'),
      (18, 'J43 à J46',           17, 'Anti-coccidien (6+ semaines)',       'Anti-Cox',                      'Eau de boisson',         'antiparasite', 0, 'anti-cox'),
      (19, 'J56',                 18, 'Variole Aviaire',                    'Vaccin Variole',                'Transfixion à l''aile',  'vaccine',      1, 'variole-vaccine'),
      (20, 'J70',                 19, 'Bronchite Infectieuse',              'Vaccin BI ou équivalent',       'Eau de boisson',         'vaccine',      1, 'hb1-vaccine'),
      (21, 'Mois 3',              20, 'Typhose',                            'Vaccin Typhose',                'Injection IM',           'vaccine',      1, NULL),
      (22, 'J140',                21, 'Newcastle + Bronchite',              'Vaccin Newcastle + BI',         'Injection 1 dose IM',    'vaccine',      1, 'lasota-vaccine'),
      (23, 'Chaque mois',         22, 'Déparasitage systématique',          'Leva (rappel mensuel)',          'Eau de boisson',         'antiparasite', 0, 'leva'),
      (24, 'Après chaque vaccin', 23, 'Renfort immunitaire',                'Amin''Total (vitamines)',        'Eau de boisson',         'vitamin',      0, 'amin-total');
    `);

    // Notifications initiales
    await txn.execAsync(`
      INSERT INTO notifications (id, userId, title, message, status, frequency, scheduledAt) VALUES
      (1, NULL, 'Rappel Alimentation', 'Il est 7h00. C''est l''heure du premier repas pour vos bandes.', 'pending', 'daily', 700),
      (2, NULL, 'Rappel Alimentation', 'Il est 15h00. N''oubliez pas de distribuer le second repas.', 'pending', 'daily', 1500),
      (3, NULL, 'Rappel de Notes',     'Il est 20h00. Avez-vous des notes ou des événements à enregistrer aujourd''hui ?', 'pending', 'daily', 2000);
    `);

    // Traitements
    await txn.execAsync(`
      INSERT INTO disease_treatments (id, diseaseSlug, treatmentType, title, description, dosage, medicationSlug, stock) VALUES
      (1, 'newcastle',    'pharma', 'Soutien vitaminé',         'Il n''y a pas de remède. On administre des vitamines pour soutenir les survivants.', 'Amin''Total : 3 jours', 'amin-total', 1),
      (2, 'coccidiose',   'pharma', 'Traitement Amprolium',     'Traitement de choix pour les poussins. Action rapide sur les oocystes.',             '1g / Litre d''eau',     'amprolium',  1),
      (3, 'coccidiose',   'pharma', 'Traitement Anti-Cox',      'Utilisé pour les oiseaux plus âgés ou en cas de résistance.',                        '1ml / Litre d''eau',    'anti-cox',   1),
      (4, 'gumboro',      'pharma', 'Réhydratation & Vitamines','Contre les effets immunosuppresseurs. Hepaturyl + Amin''Total.',                      '3-5 jours',             'hepaturyl',  1),
      (5, 'coriza',       'pharma', 'Alfaceryl (Antibio)',      'Efficace contre les sécrétions faciales et les râles.',                              '1g / 2 Litres',         'alfaceryl',  1),
      (6, 'coriza',       'pharma', 'Oxy 50% (Antibio)',        'Alternative puissante pour les cas persistants.',                                    '1 CC / 10 Litres',      'oxy-50',     1),
      (7, 'salmonellose', 'pharma', 'Oxy 50%',                  'Traitement antibiotique large spectre rapide.',                                       '5 jours consécutifs',   'oxy-50',     1);
    `);

    // Conseils maladies
    await txn.execAsync(`
      INSERT INTO disease_advice (id, diseaseSlug, advice, sortOrder) VALUES
      (1, 'newcastle',  'Vacciner à J3 (Hitchner B1), rappels obligatoires à J24, J40 et J140.', 1),
      (2, 'newcastle',  'Signaler immédiatement tout cas suspect aux autorités vétérinaires.',    2),
      (3, 'coccidiose', 'Maintenir la litière toujours sèche — l''humidité favorise les oocystes.', 1),
      (4, 'coccidiose', 'Éviter le surpeuplement dans les bâtiments.',                           2);
    `);

  }); // fin withExclusiveTransactionAsync

  // user_version DOIT être défini HORS transaction sur expo-sqlite
  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  console.log('✅ SQLite Initialisée avec succès, version:', DATABASE_VERSION);
}
