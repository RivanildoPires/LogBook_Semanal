# Logbook Semanal

Diário pessoal de atividades físicas: planejamento semanal, registro do que foi realizado,
histórico e estatísticas. Funciona 100% offline, sem conta; os dados ficam em SQLite no aparelho.

Expo SDK 58 · React Native · TypeScript · Expo Router · expo-sqlite.

## Rodar em desenvolvimento

```bash
npm install
npm start          # escaneie o QR code com o Expo Go (SDK 58)
```

Se o Expo avisar que a porta 8081 está ocupada, feche o outro processo Metro antes;
um servidor antigo nessa porta faz o celular carregar o app errado.

## Verificações

```bash
npm run typecheck  # app + testes
npm run lint
npm test           # regras de negócio contra um SQLite real (node:sqlite)
```

## Gerar o APK

O build é feito na nuvem pelo EAS (não precisa de Android Studio). Requer uma conta Expo gratuita.

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

Ao terminar, o EAS mostra um link/QR code para baixar o `.apk` e instalar no celular
(permita "instalar apps de fontes desconhecidas" quando o Android pedir).

- `preview` → `.apk` para instalar direto no aparelho.
- `production` → `.aab` para publicar na Google Play (incrementa o `versionCode` sozinho).

Antes de distribuir, troque os ícones padrão em `assets/` (`icon.png`, `android-icon-*.png`,
`splash-icon.png`) e ajuste `version` / `android.versionCode` em `app.json` a cada nova versão.

> O APK é um app separado do Expo Go: os dados registrados no Expo Go **não** aparecem nele.
> Para levá-los, use Ajustes → Exportar backup no Expo Go e Ajustes → Restaurar backup no APK.

## Estrutura

```
src/
  app/            telas (Expo Router)
  components/     interface reutilizável
  database/       conexão, migrations, repositórios (SQL)
  services/       regras de negócio (atividades, planejamento, estatísticas, backup)
  hooks/          integração dos dados com as telas
  types/ utils/ constants/
tests/            testes das regras com SQLite real
```
