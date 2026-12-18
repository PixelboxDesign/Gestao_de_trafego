const fs = require('fs');

const file = 'server.js';
let content = fs.readFileSync(file, 'utf8');

// Substituições de emojis por texto
const replacements = {
  '­ƒÜÇ': '[SERVER]',
  '­ƒô▒': '[INFO]',
  '­ƒîÉ': '[NGROK]',
  '­ƒîì': '[URL]',
  'Ô£à': '[OK]',
  'ÔÜá´©Å': '[AVISO]',
  'ÔØî': '[ERRO]',
  '­ƒöä': '[SYNC]',
  'ÔåÆ': '>',
  '­ƒôñ': '[ENVIO]',
  '­ƒû╝´©Å': '[MEDIA]',
  '­ƒôª': '[DOWNLOAD]',
  'Ô¼ç´©Å': '[DOWNLOAD]',
  '├®': 'ê',
  '├│': 'ó',
  '├ó': 'ã',
  '├º': 'ú',
  '├¡': 'á',
  '├®': 'í',
  '├¬': 'í',
  'â': 'á',
  '├º├úo': 'ção',
  '├írio': 'ário',
  '├®dia': 'ídia',
  '├║mero': 'úmero',
  '├║nel': 'únel',
  '├║blica': 'ública',
  '├¡': 'á'
};

for (const [wrong, correct] of Object.entries(replacements)) {
  const regex = new RegExp(wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  content = content.replace(regex, correct);
}

fs.writeFileSync(file, content, 'utf8');
console.log('[OK] Encoding corrigido em server.js');
