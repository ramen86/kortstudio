# Kortstudio

En svensk, utbyggbar webbapp för att skapa personliga julkort och andra kort från illustrerade mallar — med direkt inklistring av foton, smidig bild- och textredigering samt utskriftsklar PDF-export i 300 DPI.

## Funktioner

- **Utbyggbar arkitektur**: Börjar med **Julkort** och är förberedd med kategoriregister för *Födelsedag*, *Tackkort*, *Dop & Namngivning*, *Bröllop* och *Inbjudan* (plus möjlighet att börja från ett tomt kort i valfri kategori).
- **20 illustrerade mallar**: Laddas dynamiskt vid körning från `public/templates/batch-1.json` och `public/templates/batch-2.json`. Du kan byta mall och samtidigt behålla dina uppladdade foton och texter.
- **Smidig fotoredigering**:
  - Klistra in bilder direkt från urklipp (`Ctrl+V` / `Cmd+V`), dra och släpp bildfiler eller klicka för att ladda upp.
  - Dra i bilden för att panorera, skrolla eller använd reglaget för zoom (50–300 %), rotera (`-45°` till `+45°` samt `±90°`).
  - Fotofilter: ljusstyrka, kontrast, färgmättnad, varm/vintage-ton och svartvitt.
  - Byt form på varje fotoram (*rektangel*, *rundad*, *valv*, *cirkel*) och lägg till, flytta, ändra storlek eller ta bort fotoramar på valfri sida.
- **Text & typografi**:
  - Klicka eller dubbelklicka på valfri text för att redigera, eller dra för att flytta.
  - 10 utvalda Google Fonts med fullt stöd för **å ä ö Å Ä Ö** (*Playfair Display*, *Cormorant Garamond*, *Cinzel*, *Lora*, *Libre Baskerville*, *Great Vibes*, *Dancing Script*, *Caveat*, *Montserrat*, *Inter*).
- **Flexibla format & pappersstorlekar**:
  - **Kortformat**: Vikt kort (4 sidor), Dubbelsidigt (2 sidor) eller Ensidigt (1 sida).
  - **Pappersstorlekar**: A4 vikt → A5 (148,5 × 210 mm), A5, A6/Vykort, 10 × 15 cm, 15 × 15 cm kvadratiskt, 5 × 7 tum samt anpassad storlek i mm.
  - **Uppslagsvy**: Förhandsgranska hur arken och vikningen ser ut innan utskrift.
- **Utskriftsklar export (300 DPI)**:
  - **PDF**: För vikt 4-sidigt kort monteras sidorna automatiskt på 2 liggande dubbelark med vikmarkeringar (Ark 1: Baksida + Framsida, Ark 2: Insida vänster + Insida höger). Skriv ut dubbelsidigt, *vänd längs kortsidan*, *100 % skala*.
  - **PNG**: Högupplöst export av enskilda sidor.
  - **Projektfil (.json)** + automatisk lokal sparning i webbläsaren (`localStorage`).

## Kom igång lokalt

```bash
npm install
npm run dev
```

Öppna sedan adressen som Vite visar (normalt `http://localhost:5173`).

## Bygga för produktion

```bash
npm run build
```

Den färdiga statiska appen hamnar i `dist/` och använder relativa sökvägar (`base: './'`), så den fungerar direkt på både GitHub Pages och Vercel.

## Publicera på GitHub Pages eller Vercel

### GitHub Pages (automatiskt)
Repot innehåller färdig GitHub Actions-workflow i `.github/workflows/deploy-pages.yml`.
1. Pusha projektet till `main` på GitHub.
2. Gå till **Settings → Pages** i ditt GitHub-repo och välj **Source: GitHub Actions**.
3. Vid varje push till `main` byggs och publiceras Kortstudio automatiskt.

### Vercel
1. Importera GitHub-repot på [vercel.com](https://vercel.com).
2. Vercel identifierar automatiskt Vite (`npm run build`, output `dist`) — klicka på **Deploy**.

## Lägga till fler mallar eller kategorier

- **Nya mallar**: Lägg bildfiler i `public/templates/` och lägg till mallobjekt i `public/templates/batch-1.json` eller `batch-2.json` (se typen `CardTemplate` i `src/types/card.ts`).
- **Nya kategorier**: Lägg till eller aktivera kategorier i `src/data/categories.ts`.
