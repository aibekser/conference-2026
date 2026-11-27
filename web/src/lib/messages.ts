// Every result code from the database, in words a guest understands.
import type { BookCode, CancelCode } from './api';

export const bookMessage: Record<BookCode, string> = {
  booked: 'Тіркелдіңіз!',
  switched: 'Секция ауыстырылды.',
  already: 'Сіз бұл секцияға тіркелгенсіз.',
  full: 'Өкінішке қарай, орын қалмады. Басқа секцияны таңдаңыз.',
  closed: 'Тіркеу жабылды: секциялар басталып кетті.',
  cancelled: 'Бұл секция өтпейді.',
  has_role: 'Сіз модератор немесе баяндамашысыз, тіркелудің қажеті жоқ.',
  not_found: 'Қате орын алды. Бетті жаңартып көріңіз.',
};

export const cancelMessage: Record<CancelCode, string> = {
  cancelled: 'Тіркеуіңіз жойылды.',
  nothing: 'Сізде белсенді тіркеу жоқ.',
};

export const roleLabel = { moderator: 'модераторысыз', speaker: 'баяндамашысыз' } as const;
