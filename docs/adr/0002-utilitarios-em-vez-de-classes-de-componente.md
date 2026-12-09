# Utilitários em vez de classes de componente

O painel de estilos do Onlook edita classes utilitárias da marcação, não classes de componente definidas em CSS. Um componente com `.glass` ou `.chip-contrast` fica opaco para o editor visual e para quem for consumir o Registry.

Decisão: componentes reutilizáveis declaram estilo com utilitários Tailwind na própria marcação. Classes de componente ficam restritas a padrões que utilitário não expressa, como o `backdrop-filter` do vidro, e mesmo esses precisam de um caminho de edição pelo canvas.

Trade-off aceito: marcação mais longa, em troca de editabilidade no canvas e de portabilidade na exportação.
