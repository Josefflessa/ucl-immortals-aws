# Histórico e resumo de competição

O resumo deve apresentar o resultado, campanha, confrontos e destaques com hierarquia clara no celular e no PC. O histórico deve identificar o modo, permitir localizar e ordenar campanhas, favoritar por conta e abrir os detalhes disponíveis.

Para competições online, o servidor é a fonte dos participantes e de seus resultados. Cada resumo deve registrar os dados disponíveis no momento da gravação, distinguindo participações parciais de competição finalizada. Históricos antigos não podem inventar resultados não salvos. Favoritos precisam sobreviver à troca de dispositivo e não devem depender só da página carregada. Filtros e ordenação precisam operar sobre o histórico completo, não apenas sobre os dez registros visíveis.

Critérios: acesso pelo fim da competição e pelo histórico, modos solo e online e competições personalizadas, omissão de dados antigos não registrados, consultas paginadas e indexadas, alteração de favorito limitada à conta, compatibilidade do treino e cobertura de API e interface.

Implementação: filtros de temporada, modo, títulos e favoritos, mais ordenação por data, são aplicados no servidor antes da paginação em ambas as listas. Favoritos são gravados na linha da competição e vinculados à conta. Cada nova gravação online registra o desempenho dos participantes no instante do salvamento. Relatórios antigos sem esses dados simplesmente não exibem a seção de participantes. O relatório ao vivo usa os resultados disponíveis na sala. O cabeçalho e os indicadores do resumo usam a mesma composição para campanha e histórico.

Custo esperado: abrir uma lista faz uma contagem filtrada e lê até dez linhas pelo índice da conta, com varredura adicional das entradas da conta quando filtros não são cobertos pelo índice. Favoritar faz uma leitura pontual e no máximo uma gravação. Os dados dos participantes são calculados em memória a partir dos resultados já carregados na sala, sem consultas D1 extras.
