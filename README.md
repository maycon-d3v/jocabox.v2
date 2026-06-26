# JocaBox v2

## 1. Contexto do Projeto
O **JocaBox v2** é uma plataforma de vídeos alternativa ao YouTube, desenvolvida especificamente para crianças autistas, com foco inicial no Joca. 
O aplicativo visa proporcionar um ambiente seguro, com baixo estímulo visual e uma experiência de usuário (UX) extremamente intuitiva.

A principal inovação desta versão é o sistema de **"Iscas" (Rewards/Quizzes)**. Baseado em metodologias terapêuticas (como a ABA), o app exige que a criança realize uma pequena tarefa cognitiva (um quiz de arrastar e soltar, encaixe de formas, cores, etc.) para "desbloquear" um vídeo. Ao concluir a tarefa, a criança ganha créditos para assistir ao vídeo escolhido um número `[X]` de vezes antes que um novo bloqueio exija outro quiz. 

## 2. Decisões de Arquitetura

O projeto adota uma arquitetura cliente-servidor (SPA/API) moderna e leve, otimizada para rodar com fluidez em dispositivos mais antigos (como o iPad Air 2).

### 2.1. Frontend (SPA / PWA)
*   **Stack:** React + Vite.
*   **PWA (Progressive Web App):** O aplicativo será instalável na tela inicial do dispositivo, operando em modo tela cheia (standalone) para remover as distrações da interface do navegador.
*   **Gerenciamento de Estado:** Zustand (ou Context API) para manter o controle de créditos e perfil do usuário ativo sem sobrecarga.
*   **Animações:** Restritas a transições CSS (`transform` e `opacity`) aceleradas por GPU, evitando bibliotecas pesadas de animação que causariam engasgos no iPad Air 2.

### 2.2. Backend (API)
*   **Stack:** .NET Core (C# 10) usando Minimal APIs para garantir baixo consumo de recursos e alta velocidade de resposta.
*   **Hospedagem (Testes e Produção):** Render (gratuito) ou Fly.io para a API.
*   **Banco de Dados:** **MongoDB Atlas** (cluster gratuito) ou **Supabase (PostgreSQL)**. Ambos oferecem excelentes planos gratuitos para projetos desse porte, não exigindo gerenciamento de servidores e com integração perfeita com .NET Core.

## 3. Diretrizes de UI / UX

*   **Baixo Estímulo Visual:** A paleta de cores será composta por tons pastel e terrosos, evitando cores vibrantes (neon), alto contraste excessivo e brancos puros.
*   **Player de Vídeo:** Será aplicada uma sobreposição (overlay) suave e semi-transparente ou um filtro CSS de dessaturação nos vídeos para minimizar a luminosidade e estímulos intensos durante a reprodução.
*   **Interações Tolerantes:** Elementos de interface grandes, cantos bem arredondados (`border-radius`), e áreas de acerto (hitboxes) superdimensionadas nos quizzes de "arrastar e soltar", facilitando a interação de crianças pequenas.
*   **Feedback Sem Sobrecarga:** As recompensas (ao acertar um quiz) utilizarão animações suaves, sons calmos e curtos, evitando excessos de partículas ou piscas na tela.

## 4. Estrutura de Pastas

*   `/assets`: Recursos visuais do aplicativo (avatares, ícones).
*   `/JocaBox.Api`: Backend da aplicação desenvolvido em .NET Core.
*   `/JocaBox.Web`: Frontend da aplicação (React + Vite) - *a ser inicializado*.

## 5. Próximos Passos
1. Finalizar a estruturação do frontend (React Vite).
2. Definir a paleta de cores definitiva nos tokens CSS do frontend.
3. Desenvolver a tela de Seleção de Avatares consumindo a pasta `/assets`.
4. Desenvolver o motor base do Quiz (mecânica de Drag & Drop).
