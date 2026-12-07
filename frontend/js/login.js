
async function entrar() {
    const usuario = document.getElementById("usuario").value.trim();
    const senha = document.getElementById("senha").value;
    const mensagem = document.getElementById("mensagem");

    mensagem.textContent = "";

    if (!usuario || !senha) {
        mensagem.textContent = "Digite seu usuário e senha.";
        return;
    }

    try {
        const resposta = await fetch("/login", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ usuario, senha })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.erro || "Erro no login.");
        }

        const paginas = {
            admin: "admin.html",
            atendimento: "atendimento.html",
            triagem: "triagem.html",
            medico: "medico.html",
            almoxarifado: "almoxarifado.html"
        };

        const tipo = String(dados.tipo || "").trim().toLowerCase();

        const pagina = paginas[tipo];

        if (!pagina) {
            throw new Error("Setor não reconhecido: " + tipo);
        }

        localStorage.setItem("usuarioLogado", JSON.stringify({
            id: dados.id,
            usuario: dados.usuario,
            tipo: tipo
        }));

        window.location.href = pagina;

    } catch (erro) {
        mensagem.textContent = erro.message;
        console.error("Erro no login:", erro);
    }
}
