# Nilton Santos 3D: ingressos com vista da cadeira

Conceito de venda de ingressos imersiva para o Estádio Nilton Santos: o torcedor gira o estádio em 3D,
escolhe o setor, escolhe a cadeira e **vê a vista daquele lugar antes de comprar**. Funciona no
navegador, em computador e celular.

> Projeto de portfólio, independente e **sem vínculo oficial** com o Botafogo, o estádio ou qualquer
> empresa de ingressos. Jogos, preços, ocupação e pagamento são fictícios. Nome e escudo pertencem aos
> seus respectivos donos.

![Estádio em 3D](docs/estadio.jpg)

## O que dá para fazer
- Girar o estádio inteiro e escolher o setor pelo 3D, pela lista ou pelo minimapa
- Escolher a cadeira entre mais de 45 mil e ver a vista dela
- Alternar entre dia e noite
- Montar o carrinho (inteira, meia etc.) e simular o pagamento até o ingresso com QR code
- Painel do clube para liberar ou bloquear setores

| Escolha do setor | Vista da cadeira | De noite |
| --- | --- | --- |
| ![Setor](docs/setor.jpg) | ![Vista](docs/vista.jpg) | ![Noite](docs/noite.jpg) |

## Tecnologias
React 19, TypeScript, Vite, Three.js com React Three Fiber, zustand e Blender (modelagem e sombras
por script). Desenvolvido com apoio de IA (Claude).

## Destaques técnicos
- **Estádio paramétrico:** a geometria é gerada por código (superelipse, anéis por ângulo), modelada a
  partir de fotos. É uma aproximação visual, não a planta oficial.
- **~45 mil cadeiras** com instanciamento e nível de detalhe conforme a distância.
- **Sombras pré-calculadas** no Blender e aplicadas como lightmaps, com modelo comprimido em Draco.
- **Desempenho:** resolução adaptativa e nenhum pós-processamento, para rodar em vídeo integrado.
- **Versão em arquivo único** (`npm run pacote`) que abre direto no navegador, sem servidor.

## Rodar
```
npm install
npm run dev      # http://localhost:5173
npm run build    # produção (dist/)
```

## Organização
- `src/lib/stadium.ts`: geometria, setores, cadeiras e mosaico das arquibancadas
- `src/lib/commerce.ts`: jogos, preços e ocupação fictícios
- `src/three/`: cena 3D (degraus, cadeiras, cobertura, arcos, campo, câmera)
- `src/ui/`: lista de setores, painéis, carrinho, checkout, painel do clube e minimapa
- `blender/`: scripts que modelam a estrutura e calculam as sombras (`npm run modelo`, com Blender 5.3;
  caminho pela variável `BLENDER`)

Se a geometria em `src/lib/stadium.ts` mudar, rode `npm run modelo` de novo e confira as constantes
repetidas no início de `blender/build.py`.

## Para usar dados reais
Com o mapa de assentos oficial, basta trocar `getSeats()` por um carregador que preencha `SeatSet`
(posição, giro, fila e cadeira). O restante (3D, interface e carrinho) continua igual.

## Autor
Felipe Fernandes
