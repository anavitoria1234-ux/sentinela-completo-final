
const menuHTML = `
<aside id="sidebar" class="sidebar">

    <div class="sidebar-header">
        <div class="logo-icon">🏥</div>

        <div class="logo-text">
            <strong>VAI DAR BOM</strong>
            <small>Gestão Hospitalar</small>
        </div>
    </div>

    <button class="menu-toggle" id="menuToggle">
        ☰
    </button>

    <nav class="sidebar-nav">

        <span class="menu-section">PRINCIPAL</span>

        <a href="atendimento.html" class="menu-link">
            <span class="menu-icon">🏥</span>
            <span class="menu-label">Atendimento</span>
        </a>

        <a href="triagem.html" class="menu-link">
            <span class="menu-icon">🩺</span>
            <span class="menu-label">Triagem</span>
        </a>

        <a href="medico.html" class="menu-link">
            <span class="menu-icon">👨‍⚕️</span>
            <span class="menu-label">Médicos</span>
        </a>

        <span class="menu-section">GESTÃO</span>

        <a href="almoxarifado.html" class="menu-link">
            <span class="menu-icon">📦</span>
            <span class="menu-label">Almoxarifado</span>
        </a>

        <a href="tv.html" class="menu-link">
            <span class="menu-icon">📺</span>
            <span class="menu-label">Painel de TV</span>
        </a>

        <a href="notificacoes.html" class="menu-link">
            <span class="menu-icon">🔔</span>
            <span class="menu-label">Notificações</span>
        </a>

    </nav>

    <div class="sidebar-bottom">
        <div class="system-version">
            MEDTECH / GESTÃO HOSPITALAR
        </div>
    </div>

</aside>
`;

document.body.insertAdjacentHTML("afterbegin", menuHTML);

// IDENTIFICAR PÁGINA ATUAL
const paginaAtual = window.location.pathname.split("/").pop();

document.querySelectorAll(".menu-link").forEach(link => {
    if (link.getAttribute("href") === paginaAtual) {
        link.classList.add("active");
    }
});

// BOTÃO DE RECOLHER MENU
const botaoMenu = document.getElementById("menuToggle");

// RECUPERAR PREFERÊNCIA SALVA
if (localStorage.getItem("menuRecolhido") === "true") {
    document.body.classList.add("menu-recolhido");
}

// RECOLHER E EXPANDIR
botaoMenu.addEventListener("click", () => {

    document.body.classList.toggle("menu-recolhido");

    const recolhido =
        document.body.classList.contains("menu-recolhido");

    localStorage.setItem("menuRecolhido", recolhido);

});
