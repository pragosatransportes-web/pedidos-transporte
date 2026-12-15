# Importar pedidos (tabela de necessidades do Copilot) — desenho

**Porquê:** tirar à logística a transcrição de e-mails para pedidos. O Copilot resume a caixa de correio numa tabela com colunas fixas; a app lê-a e deixa cada linha pré-preenchida. Nenhum pedido é criado sem validação humana.

**Abordagem escolhida:** conversão por regras, sem IA (sem custos de API). Alternativa posta de parte por agora: IA na app (Claude via função no servidor), a acrescentar só se o Copilot falhar no formato.

## Entrada
Excel ou texto colado com as colunas: ID · Data · Hora · Nº Obra · Obra/Local · Tipo · Origem · Destino · Material/Equipamento · Quantidade · Unidade · Viatura pedida · Classificação · Grupo de frete · Pedido a alterar · Requisitante · Contacto receção · Ref. e-mail · Observações.

## Regras (importar.js, testável em Node)
- Tipo: Atribuir viatura→viatura, Armazém→armazem, Fornecedor→fornecedor, Recolha→recolha, Máquina→maquina, Cisterna→cisterna, Massas/Fresagem→massas, **Agregados→fornecedor** (pedreira como fornecedor), **Resíduos→recolha** (decisão provisória).
- Linhas com o mesmo grupo de frete, dia, tipo, origem e destino (armazém, fornecedor, recolha) juntam-se num só pedido com vários materiais.
- Listas: **Alterações** (Alteração/Acréscimo), **Informação pendente** (falta data, obra encontrada na plataforma, origem, destino, material, quantidade, ou é Condicional), **Pré-preenchidos** (o resto). A classificação é calculada ao mostrar, por isso criar uma obra em falta move a linha sozinha.
- Chave estável por linha (ref. do e-mail + data + hora + tipo + obra + percurso + materiais): reimportar o mesmo ficheiro não duplica.

## Na app
- Menu Pedidos › Importar pedidos (só perfis com gestão de logística). Coleção `importacoes` (sem alterações à base de dados).
- Validar abre o formulário de novo pedido pré-preenchido; ao gravar, a linha passa a Tratada com o nº do pedido. Descartar pede motivo. Alterações sugerem os pedidos existentes da mesma obra e dia ("Ver P…"), "Criar como novo" ou "Já tratado". Tratados podem ser reabertos.
- O que fica sempre para a pessoa escolher no formulário: tipo de viatura/equipamento, box de carga (armazém) e viatura (fornecedor).
