/* ==========================================================
   config.js — ONDE FICA A API

   Vazio = a API está no mesmo endereço do site (é o que acontece
   quando o servidor Node/Express entrega o site e a API juntos —
   o padrão do projeto).

   Se um dia o site for hospedado separado da API, mude para o
   endereço dela, por exemplo:
     window.YOURCLOTH_API_URL = "https://yourcloth-api.exemplo.com";
   (e libere esse endereço em CORS_ORIGIN no .env do servidor).
   ========================================================== */
window.YOURCLOTH_API_URL = window.YOURCLOTH_API_URL || "";
