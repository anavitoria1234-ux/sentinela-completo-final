
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const session = require("express-session");

const app = express();
const PORT = process.env.PORT || 3000;

// ==================================
// CAMINHO DO FRONTEND
// ==================================

const FRONTEND_DIR = path.resolve(__dirname, "../frontend");

console.log("Pasta frontend:", FRONTEND_DIR);
console.log(
    "Login encontrado:",
    fs.existsSync(path.join(FRONTEND_DIR, "login.html"))
);

// ==================================
// CONFIGURAÇÕES
// ==================================

app.use(express.json());

app.use(cors({
    origin: true,
    credentials: true
}));

app.use(session({
    secret: process.env.SESSION_SECRET || "hospital-pro-chave-local",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production"
    }
}));

// ==================================
// USUÁRIOS
// ==================================

const usuarios = [
    { usuario: "admin", senha: "123", tipo: "admin" },
    { usuario: "atendimento", senha: "123", tipo: "atendimento" },
    { usuario: "triagem", senha: "123", tipo: "triagem" },
    { usuario: "medico", senha: "123", tipo: "medico" },
    { usuario: "almoxarifado", senha: "123", tipo: "almoxarifado" }
];

// ==================================
// PÁGINAS
// ==================================

const paginas = {
    admin: "/admin.html",
    atendimento: "/atendimento.html",
    triagem: "/triagem.html",
    medico: "/medico.html",
    almoxarifado: "/almoxarifado.html"
};

// ==================================
// BANCO DE DADOS
// ==================================

const DB_FILE = path.join(__dirname, "db.json");

function readDB() {
    if (!fs.existsSync(DB_FILE)) {
        const inicial = {
            usuarios: [],
            pacientes: [],
            triagens: [],
            consultas: []
        };

        writeDB(inicial);
        return inicial;
    }

    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));

    db.usuarios = Array.isArray(db.usuarios) ? db.usuarios : [];
    db.pacientes = Array.isArray(db.pacientes) ? db.pacientes : [];
    db.triagens = Array.isArray(db.triagens) ? db.triagens : [];
    db.consultas = Array.isArray(db.consultas) ? db.consultas : [];

    return db;
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

// ==================================
// ROTAS PÚBLICAS
// ==================================

app.get("/login.html", (req, res) => {
    res.sendFile(path.join(FRONTEND_DIR, "login.html"));
});

app.post("/login", (req, res) => {
    const { usuario, senha } = req.body;

    const user = usuarios.find(u =>
        u.usuario === usuario && u.senha === senha
    );

    if (!user) {
        return res.status(401).json({
            erro: "Usuário ou senha incorretos."
        });
    }

    req.session.regenerate((erro) => {
        if (erro) {
            return res.status(500).json({
                erro: "Erro ao iniciar sessão."
            });
        }

        req.session.usuario = {
            usuario: user.usuario,
            tipo: user.tipo
        };

        req.session.save((erro) => {
            if (erro) {
                return res.status(500).json({
                    erro: "Erro ao salvar sessão."
                });
            }

            res.json({
                sucesso: true,
                pagina: paginas[user.tipo]
            });
        });
    });
});

app.get("/usuario-logado", (req, res) => {
    if (!req.session.usuario) {
        return res.status(401).json({
            erro: "Não está logado."
        });
    }

    res.json(req.session.usuario);
});

app.post("/logout", (req, res) => {
    req.session.destroy((erro) => {
        if (erro) {
            return res.status(500).json({
                erro: "Erro ao sair."
            });
        }

        res.clearCookie("connect.sid");

        res.json({ sucesso: true });
    });
});

// ==================================
// REDIRECIONAMENTO INICIAL
// ==================================

app.get("/", (req, res) => {
    if (!req.session.usuario) {
        return res.redirect("/login.html");
    }

    const tipo = req.session.usuario.tipo;

    return res.redirect(paginas[tipo] || "/login.html");
});

// ==================================
// PROTEÇÃO DAS PÁGINAS
// ==================================

app.use((req, res, next) => {

    // Arquivos estáticos do login
    if (
        req.path.startsWith("/css/") ||
        req.path.startsWith("/js/") ||
        req.path === "/vaidarbom.png"
    ) {
        return next();
    }

    // Páginas HTML protegidas
    if (req.path.endsWith(".html")) {

        if (!req.session.usuario) {
            return res.redirect("/login.html");
        }

        const tipo = req.session.usuario.tipo;

        // Administrador acessa todas
        if (tipo === "admin") {
            return next();
        }

        // Outros acessam somente sua página
        if (req.path !== paginas[tipo]) {
            return res.status(403).send(
                "Acesso não permitido para seu setor."
            );
        }
    }

    next();
});

// ==================================
// ARQUIVOS DO FRONTEND
// ==================================

app.use(express.static(FRONTEND_DIR));

// ==================================
// PROTEÇÃO DAS OPERAÇÕES
// ==================================

function protegerSetor(...setores) {
    return (req, res, next) => {

        if (!req.session.usuario) {
            return res.status(401).json({
                erro: "Faça login primeiro."
            });
        }

        if (
            req.session.usuario.tipo !== "admin" &&
            !setores.includes(req.session.usuario.tipo)
        ) {
            return res.status(403).json({
                erro: "Você não tem permissão."
            });
        }

        next();
    };
}

// ==================================
// ATENDIMENTO
// ==================================

app.post("/atendimento", protegerSetor("atendimento"), (req, res) => {
    try {
        const db = readDB();

        const paciente = {
            id: Date.now(),
            nome: req.body.nome,
            cpf: req.body.cpf,
            tipo: req.body.tipo,
            status: "triagem",
            createdAt: new Date().toISOString()
        };

        db.pacientes.push(paciente);
        writeDB(db);

        res.json(paciente);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            erro: "Erro ao cadastrar paciente."
        });
    }
});

// ==================================
// TRIAGEM
// ==================================

app.post("/triagem", protegerSetor("triagem"), (req, res) => {
    try {
        const db = readDB();

        let risco = req.body.risco;
        const temperatura = Number(req.body.temperatura);

        if (
            req.body.temperatura !== "" &&
            req.body.temperatura != null &&
            Number.isFinite(temperatura) &&
            temperatura >= 39
        ) {
            risco = "vermelho";

        } else if (
            req.body.temperatura !== "" &&
            req.body.temperatura != null &&
            Number.isFinite(temperatura) &&
            temperatura >= 38
        ) {
            risco = "amarelo";

        } else if (!risco) {
            risco = "verde";
        }

        const triagem = {
            id: Date.now(),
            nome: req.body.nome,
            sintoma: req.body.sintoma,
            temperatura: req.body.temperatura,
            alergia: req.body.alergia,
            observacao: req.body.observacao,
            risco,
            status: "aguardando_medico",
            createdAt: new Date().toISOString()
        };

        db.triagens.push(triagem);
        writeDB(db);

        res.json(triagem);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            erro: "Erro ao registrar triagem."
        });
    }
});

// ==================================
// LISTAR TRIAGENS
// ==================================

app.get("/triagens", protegerSetor("triagem", "medico"), (req, res) => {
    const db = readDB();
    res.json(db.triagens);
});

// ==================================
// MEDICAÇÕES
// ==================================

app.get("/lista-medicacoes", protegerSetor("medico"), (req, res) => {
    res.json([
        "Dipirona",
        "Paracetamol",
        "Ibuprofeno",
        "Amoxicilina",
        "Azitromicina",
        "Loratadina",
        "Omeprazol",
        "Buscopan",
        "Dramin",
        "Soro fisiológico"
    ]);
});

// ==================================
// CONSULTA MÉDICA
// ==================================

app.post("/consulta", protegerSetor("medico"), (req, res) => {
    try {
        const db = readDB();

        const consulta = {
            id: Date.now(),
            paciente: req.body.paciente,
            diagnostico: req.body.diagnostico,
            medicacao: req.body.medicacao,
            obs: req.body.obs,
            createdAt: new Date().toISOString()
        };

        db.consultas.push(consulta);
        writeDB(db);

        res.json(consulta);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            erro: "Erro ao salvar consulta."
        });
    }
});

// ==================================
// HISTÓRICO DE CONSULTAS
// ==================================

app.get("/medicacoes", protegerSetor("medico"), (req, res) => {
    const db = readDB();
    res.json(db.consultas);
});

// ==================================
// INICIAR SERVIDOR
// ==================================

const servidor = app.listen(PORT, () => {
    console.log("-----------------------------------");
    console.log("HOSPITAL PRO");
    console.log("Servidor iniciado com sucesso!");
    console.log(`Endereço: http://localhost:${PORT}`);
    console.log("-----------------------------------");
});

servidor.on("close", () => {
    console.log("ATENÇÃO: O servidor foi encerrado!");
});

servidor.on("error", (erro) => {
    console.log("ERRO NO SERVIDOR:", erro);
});