# Nilton Santos 3D — Plataforma imersiva de ingressos (demo)

Demo de portfólio: escolha o setor no estádio em 3D, a cadeira, e veja a vista dela antes de comprar.
Desktop e celular. Dados e pagamento são **fictícios/simulados**.

## Rodar
```
npm install
npm run dev      # http://localhost:5173
npm run build    # produção (dist/)
```

## Como funciona
- `src/lib/stadium.ts` — geometria paramétrica do estádio (superelipse, 2 anéis nos lados Leste/Oeste,
  anel único em Norte/Sul, ~45 mil cadeiras geradas por fila/bloco), setores e mosaico preto/branco (BFR).
- `src/lib/commerce.ts` — jogos fictícios, preços por setor (tabela do documento), ocupação determinística.
- `src/three/` — cena React Three Fiber: degraus, cadeiras instanciadas, cobertura, arcos, campo, câmera.
- `src/ui/` — interface: lista de setores, painel do setor, painel da cadeira, carrinho, checkout simulado,
  painel do clube (liberar/bloquear setores), minimapa 2D.

## Trocar a geometria por dados reais
Se o clube/Ingresse fornecer o mapa de assentos real, basta substituir `getSeats()` por um loader
que preencha `SeatSet` (posição, giro, fila, cadeira). O resto (3D, UI, carrinho) não muda.

## Versões
- `v1-demo` (tag, branch `main`): primeira versão aprovada, a mesma do vídeo.
- branch `realismo-etapa-1`: quatro arcos e pilares, rampas e anexos, pontas Norte/Sul abertas com
  pórticos e telão, mosaico BFR/escudos, túnel, bancos de reservas e guarda-corpo.

Voltar para a primeira versão: `git switch main`. Voltar para a nova: `git switch realismo-etapa-1`.
- tag `v2-etapa1`: etapa 1 aprovada.
- branch `realismo-etapa-2`: estrutura modelada no Blender (`public/models/estrutura.glb`), sombras
  calculadas nos degraus, cadeiras e campo, e grão de concreto.

## Modelo do Blender
`blender/build.py` modela e calcula as sombras. Para recriar: `npm run modelo`
(usa o Blender 5.3 portátil em `%LOCALAPPDATA%\Programs\Blender-portatil`, ou a variável `BLENDER`).
Se mudar a geometria em `src/lib/stadium.ts`, rode esse comando de novo (e confira as constantes
repetidas no início de `build.py`).
- tag `v3-etapa2`: etapa 2, antes das otimizações. Branch `fluidez`: otimizações de desempenho
  (cadeiras com nível de detalhe, sem pós-processamento, resolução adaptativa, transições rápidas).
