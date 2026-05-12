const QRCode = require('qrcode');
const sharp = require('sharp');
const path = require('path');

const URL_BOT = 'https://t.me/HospitalCayetanobot';

const salida = path.join(__dirname, '../public/qr-cayetano-poster.png');
const logoPath = path.join(__dirname, 'logo-hospital.png');

const W = 1200;
const H = 1400;

async function generar() {
  const qrBuffer = await QRCode.toBuffer(URL_BOT, {
    width: 820,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#001B4D',
      light: '#FFFFFF',
    },
  });

const logoBuffer = await sharp(logoPath)
  .resize(170, 170)
  .png()
  .toBuffer();

const qrConLogo = await sharp(qrBuffer)
  .composite([
    {
      input: Buffer.from(`
        <svg width="190" height="190" xmlns="http://www.w3.org/2000/svg">
          <circle cx="95" cy="95" r="90" fill="white"/>
        </svg>
      `),
      gravity: 'center',
    },
    {
      input: logoBuffer,
      gravity: 'center',
    },
  ])
  .png()
  .toBuffer();

  const plantilla = Buffer.from(`
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="white"/>

      <text x="600" y="120" text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif"
        font-size="78" font-weight="800" fill="#001B4D">
        Escanea para iniciar
      </text>

      <line x1="205" y1="205" x2="380" y2="205" stroke="#0056B3" stroke-width="4"/>
      <line x1="820" y1="205" x2="995" y2="205" stroke="#0056B3" stroke-width="4"/>

      <text x="600" y="225" text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif"
        font-size="42" font-weight="700" fill="#001B4D">
        Chat en Telegram
      </text>

      <rect x="205" y="1160" width="790" height="95" rx="22" fill="#0056B3"/>

      <text x="600" y="1224" text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif"
        font-size="50" font-weight="800" fill="white">
        Cayetano te atiende
      </text>

      <text x="600" y="1325" text-anchor="middle"
        font-family="Arial, Helvetica, sans-serif"
        font-size="36" font-weight="500" fill="#001B4D">
        Bot Oficial - Hospital Cayetano Heredia
      </text>
    </svg>
  `);

  await sharp(plantilla)
    .composite([
      {
        input: qrConLogo,
        top: 280,
        left: 190,
      },
    ])
    .png()
    .toFile(salida);

  console.log('QR poster generado:', salida);
}

generar().catch(console.error);