// Boas-vindas do pacote enviado para teste (só aparece no arquivo único).
import { useState } from 'react'
import { asset, isStandalone } from '../lib/assets'

export function Welcome() {
  const [open, setOpen] = useState(isStandalone)
  if (!open) return null
  return (
    <div className="welcome">
      <div className="welcome-box">
        <img src={asset('/escudo.png')} alt="" />
        <h2>Estádio Nilton Santos 3D</h2>
        <p>Escolha o lugar e veja a vista da cadeira antes de comprar.</p>
        <ol>
          <li><b>Gire o estádio</b> arrastando com o mouse; use a roda para aproximar.</li>
          <li><b>Clique num setor</b> e depois numa cadeira verde.</li>
          <li><b>Olhe em volta</b> arrastando; as setas do teclado trocam de cadeira.</li>
          <li><b>Adicione ao carrinho</b> e conclua a compra. Experimente também o botão de dia/noite.</li>
        </ol>
        <small>Demonstração conceitual: jogos, preços, ocupação e pagamento são fictícios, e o estádio é uma aproximação feita a partir de fotos. Nenhum dado é coletado ou enviado.</small>
        <button className="btn gold wide" onClick={() => setOpen(false)}>Começar</button>
      </div>
    </div>
  )
}
