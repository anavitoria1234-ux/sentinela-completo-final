
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const session = require("express-session");

const app = express();
const PORT = 3000;

// ========================================
// CONFIGURAÇÕES
// ========================================

const FRONTEND = path.join(__dirname, "../frontend");
const DB_FILE = path.join(__dirname, "db.json");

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
        secure: false,
        maxAge: 1000 * 60 * 60 * 8
    }
}));

// ========================================
// BANCO DE DADOS
// ========================================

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

function writeDB(db) {
    fs.writeFileSync(
        DB_FILE,
        JSON.stringify(db, null, 2),
        "utf8"
    );
}

// ========================================
// USUÁRIOS INICIAIS
// ========================================

const usuariosIniciais = [
    { usuario: "admin", senha: "123", tipo: "admin" },
    { usuario: "atendimento", senha: "123", tipo: "atendimento" },
    { usuario: "triagem", senha: "123", tipo: "triagem" },
    { usuario: "medico", senha: "123", tipo: "medico" },
    { usuario: "almoxarifado", senha: "123", tipo: "almoxarifado" }
];

function criarUsuariosIniciais() {
    const db = readDB();
    let alterado = false;

    usuariosIniciais.forEach(inicial => {
        const existe = db.usuarios.some(
            u => String(u.usuario).toLowerCase() === inicial.usuario
        );

        if (!existe) {
            db.usuarios.push({
                id: Date.now() + db.usuarios.length,
                ...inicial
            });

            alterado = true;
        }
    });

    if (alterado) {
        writeDB(db);
    }

    console.log("Usuários iniciais verificados.");
}

criarUsuariosIniciais();

// ========================================
// PÁGINAS DOS SETORES
// ========================================

const paginas = {
    admin: "/admin.html",
    atendimento: "/atendimento.html",
    triagem: "/triagem.html",
    medico: "/medico.html",
    almoxarifado: "/almoxarifado.html"
};

// ========================================
// AUTENTICAÇÃO
// ========================================

function protegerSetor(...setores) {
    return (req, res, next) => {

        if (!req.session.usuario) {
            return res.status(401).json({
                erro: "Faça login primeiro."
            });
        }

        const tipo = req.session.usuario.tipo;

        if (tipo !== "admin" && !setores.includes(tipo)) {
            return res.status(403).json({
                erro: "Você não tem permissão."
            });
        }

        next();
    };
}

// ========================================
// LOGIN
// ========================================

app.post("/login", (req, res) => {
    try {
        const usuario = String(req.body.usuario || "").trim();
        const senha = String(req.body.senha || "");

        const db = readDB();

        const user = db.usuarios.find(u =>
            String(u.usuario || "").trim().toLowerCase() === usuario.toLowerCase() &&
            String(u.senha || "") === senha
        );

        if (!user) {
            return res.status(401).json({
                erro: "Usuário ou senha incorretos."
            });
        }

        const pagina = paginas[user.tipo];

        if (!pagina) {
            return res.status(403).json({
                erro: "Setor sem página configurada."
            });
        }

        req.session.regenerate(erro => {
            if (erro) {
                console.error(erro);

                return res.status(500).json({
                    erro: "Erro ao iniciar sessão."
                });
            }

            req.session.usuario = {
                id: user.id,
                usuario: user.usuario,
                tipo: user.tipo
            };

            req.session.save(erro => {
                if (erro) {
                    console.error(erro);

                    return res.status(500).json({
                        erro: "Erro ao salvar sessão."
                    });
                }

                res.json({
                    sucesso: true,
                    id: user.id,
                    usuario: user.usuario,
                    tipo: user.tipo,
                    pagina
                });
            });
        });

    } catch (erro) {
        console.error("Erro no login:", erro);

        res.status(500).json({
            erro: "Erro interno no login."
        });
    }
});

// ========================================
// USUÁRIO LOGADO
// ========================================

app.get("/usuario-logado", (req, res) => {
    if (!req.session.usuario) {
        return res.status(401).json({
            erro: "Não está logado."
        });
    }

    res.json(req.session.usuario);
});

// ========================================
// LOGOUT
// ========================================

app.post("/logout", (req, res) => {
    req.session.destroy(erro => {
        if (erro) {
            return res.status(500).json({
                erro: "Erro ao sair."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            sucesso: true
        });
    });
});

// ========================================
// PÁGINA INICIAL
// ========================================

app.get("/", (req, res) => {
    if (!req.session.usuario) {
        return res.sendFile(path.join(FRONTEND, "login.html"));
    }

    const pagina = paginas[req.session.usuario.tipo];

    res.redirect(pagina || "/login.html");
});

// ========================================
// ARQUIVOS ESTÁTICOS
// ========================================

app.use(express.static(FRONTEND));

// ========================================
// PROTEÇÃO DAS PÁGINAS
// ========================================

app.use((req, res, next) => {

    if (!req.path.endsWith(".html")) {
        return next();
    }

    if (req.path === "/login.html") {
        return next();
    }

    if (!req.session.usuario) {
        return res.redirect("/login.html");
    }

    const tipo = req.session.usuario.tipo;

    if (tipo === "admin") {
        return next();
    }

    if (req.path !== paginas[tipo]) {
        return res.status(403).send(
            "Acesso não permitido para seu setor."
        );
    }

    next();
});

// ========================================
// CADASTRAR USUÁRIO
// ========================================

app.post("/usuarios", protegerSetor("admin"), (req, res) => {
    try {
        const { usuario, senha, tipo } = req.body;

        if (!usuario || !senha || !tipo) {
            return res.status(400).json({
                erro: "Preencha todos os campos."
            });
        }

        if (!paginas[tipo]) {
            return res.status(400).json({
                erro: "Setor inválido."
            });
        }

        const db = readDB();

        const existe = db.usuarios.some(
            u => u.usuario.toLowerCase() === usuario.trim().toLowerCase()
        );

        if (existe) {
            return res.status(409).json({
                erro: "Usuário já cadastrado."
            });
        }

        const novoUsuario = {
            id: Date.now(),
            usuario: usuario.trim(),
            senha,
            tipo
        };

        db.usuarios.push(novoUsuario);
        writeDB(db);

        res.status(201).json({
            mensagem: "Usuário cadastrado!",
            usuario: {
                id: novoUsuario.id,
                usuario: novoUsuario.usuario,
                tipo: novoUsuario.tipo
            }
        });

    } catch (erro) {
        console.error(erro);

        res.status(500).json({
            erro: "Erro ao cadastrar usuário."
        });
    }
});

// ========================================
// LISTAR USUÁRIOS
// ========================================

app.get("/usuarios", protegerSetor("admin"), (req, res) => {
    try {
        const db = readDB();

        res.json(db.usuarios.map(u => ({
            id: u.id,
            usuario: u.usuario,
            tipo: u.tipo
        })));

    } catch (erro) {
        res.status(500).json({
            erro: "Erro ao listar usuários."
        });
    }
});

// ========================================
// ATENDIMENTO
// ========================================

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

// ========================================
// LISTAR PACIENTES
// ========================================

app.get("/pacientes", protegerSetor(
    "atendimento",
    "triagem",
    "medico"
), (req, res) => {
    const db = readDB();
    res.json(db.pacientes);
});

// ========================================
// TRIAGEM
// ========================================

app.post("/triagem", protegerSetor("triagem"), (req, res) => {
    try {
        const db = readDB();

        const temperatura = Number(req.body.temperatura);
        let risco = req.body.risco || "verde";

        if (temperatura >= 39) {
            risco = "vermelho";
        } else if (temperatura >= 38) {
            risco = "amarelo";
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

// ========================================
// LISTAR TRIAGENS
// ========================================

app.get("/triagens", protegerSetor("triagem", "medico"), (req, res) => {
    const db = readDB();
    res.json(db.triagens);
});

// ========================================
// MEDICAÇÕES
// ========================================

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

// ========================================
// CONSULTA MÉDICA
// ========================================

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

// ========================================
// HISTÓRICO DE CONSULTAS
// ========================================

app.get("/medicacoes", protegerSetor("medico"), (req, res) => {
    const db = readDB();
    res.json(db.consultas);
});

// ========================================
// CHAMADAS NA TV
// ========================================

let chamadaAtualTV = null;
let historicoTV = [];

app.post("/tv/chamar", protegerSetor("triagem", "medico"), (req, res) => {
    try {
        const paciente = req.body.paciente || req.body.nome;

        if (!paciente || !String(paciente).trim()) {
            return res.status(400).json({
                erro: "Nome do paciente obrigatório."
            });
        }

        const chamada = {
            id: Date.now(),
            localTipo: req.body.localTipo || "CONSULTÓRIO",
            localNumero: req.body.localNumero || "01",
            paciente: String(paciente).trim(),
            data: new Date().toISOString()
        };

        chamadaAtualTV = chamada;
        historicoTV.unshift(chamada);
        historicoTV = historicoTV.slice(0, 4);

        console.log("Paciente chamado:", chamada.paciente);

        res.json({
            sucesso: true,
            chamada
        });

    } catch (erro) {
        console.error(erro);

        res.status(500).json({
            erro: "Erro ao chamar paciente."
        });
    }
});

app.get("/tv/chamada", (req, res) => {
    res.json({
        chamada: chamadaAtualTV,
        historico: historicoTV
    });
});

// ========================================
// INICIAR SERVIDOR
// ========================================

app.listen(PORT, () => {
    console.log("-----------------------------------");
    console.log("HOSPITAL PRO");
    console.log("Servidor iniciado!");
    console.log(`http://localhost:${PORT}`);
    console.log("-----------------------------------");
});
