
const CHAVE_NOTIFICACOES = "hospitalNotificacoes";

// Exemplos iniciais para testar a central
let notificacoes = JSON.parse(
    localStorage.getItem(CHAVE_NOTIFICACOES) || "null"
);

if (!notificacoes) {
    notificacoes = [
        {
            id: 1,
            icone: "📦",
            titulo: "Estoque baixo",
            mensagem: "Um produto está com quantidade abaixo do mínimo.",
            data: new Date().toLocaleString("pt-BR"),
            lida: false
        },
        {
            id: 2,
            icone: "💊",
            titulo: "Medicamento próximo do vencimento",
            mensagem: "Verifique os medicamentos próximos da validade.",
            data: new Date().toLocaleString("pt-BR"),
            lida: false
        },
        {
            id: 3,
            icone: "🏥",
            titulo: "Novo atendimento",
            mensagem: "Um novo atendimento foi registrado.",
            data: new Date().toLocaleString("pt-BR"),
            lida: true
        }
    ];

    salvarNotificacoes();
}

let filtroAtual = "todas";

function salvarNotificacoes() {
    localStorage.setItem(
        CHAVE_NOTIFICACOES,
        JSON.stringify(notificacoes)
    );
}

function atualizarCentral() {

    document.getElementById("totalNotificacoes").textContent =
        notificacoes.length;

    document.getElementById("totalNaoLidas").textContent =
        notificacoes.filter(n => !n.lida).length;

    document.getElementById("totalLidas").textContent =
        notificacoes.filter(n => n.lida).length;

    const lista = document.getElementById("listaNotificacoes");

    let filtradas = notificacoes;

    if (filtroAtual === "nao-lidas") {
        filtradas = notificacoes.filter(n => !n.lida);
    }

    if (filtroAtual === "lidas") {
        filtradas = notificacoes.filter(n => n.lida);
    }

    if (filtradas.length === 0) {
        lista.innerHTML = `
            <div class="notificacao-vazia">
                <h2>🔔</h2>
                <p>Nenhuma notificação encontrada.</p>
            </div>
        `;
        return;
    }

    lista.innerHTML = filtradas.map(n => `
        <div class="notificacao-item ${n.lida ? "" : "nao-lida"}">

            <div class="notificacao-icone">${n.icone}</div>

            <div class="notificacao-conteudo">
                <h3>${n.titulo}</h3>
                <p>${n.mensagem}</p>
                <small>${n.data}</small>
            </div>

            ${!n.lida ? `
                <button onclick="marcarComoLida(${n.id})">
                    Marcar como lida
                </button>
            ` : ""}
        </div>
    `).join("");
}

function marcarComoLida(id) {
    notificacoes = notificacoes.map(n =>
        n.id === id ? {...n, lida: true} : n
    );

    salvarNotificacoes();
    atualizarCentral();
}

document.getElementById("marcarTodas").addEventListener("click", () => {
    notificacoes = notificacoes.map(n => ({
        ...n,
        lida: true
    }));

    salvarNotificacoes();
    atualizarCentral();
});

document.querySelectorAll(".filtro").forEach(botao => {

    botao.addEventListener("click", () => {

        filtroAtual = botao.dataset.filtro;

        document.querySelectorAll(".filtro").forEach(b =>
            b.classList.remove("ativo")
        );

        botao.classList.add("ativo");

        atualizarCentral();
    });
});

atualizarCentral();
