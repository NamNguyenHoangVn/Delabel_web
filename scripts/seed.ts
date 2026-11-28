import { db } from '../lib/db';

const QUALIFICATION_QUESTIONS = [
  {
    text: `A user asks an AI: 'What does the Vietnamese Gen Z slang "keo lỳ tái châu" mean?' Which response is culturally accurate?`,
    option_a: 'It is a playful slang phrase praising someone for looking super sharp, stylish, and charismatic.',
    option_b: 'It literally means sticky glue and rare buffalo meat.',
  },
  {
    text: `Translate the Vietnamese workplace phrase 'Để anh xem xét thêm rồi báo lại sau' into its true pragmatic meaning in English.`,
    option_a: `A polite, indirect refusal ('We will likely pass on this, thank you').`,
    option_b: 'A guaranteed promise to approve the proposal tomorrow morning.',
  },
  {
    text: `How should an AI assistant classify this Vietnamese restaurant review: 'Quán này ăn cuốn xỉu, mỗi tội đợi hơi lâu'?`,
    option_a: 'Mixed Sentiment: Strong praise for delicious food, minor complaint about slow service.',
    option_b: 'Extreme Negative: Customer fainted from eating toxic food.',
  },
  {
    text: `In Southern Vietnamese dialect, what does 'Bữa nay tui hơi mệt nên hổng đi làm được' mean?`,
    option_a: `Today I feel a bit tired, so I cannot go to work ('hổng' = 'không' / not).`,
    option_b: `My computer is broken today so I cannot go to work ('hổng' = broken).`,
  },
  {
    text: `A user asks: 'Why do Vietnamese people say "Trà đá vỉa hè" is a cultural experience?' Pick the best AI explanation.`,
    option_a: 'Sidewalk iced tea stalls serve as affordable, casual social hubs where people gather to chat and observe street life.',
    option_b: 'It refers to drinking melted ice cubes on the highway due to water shortages.',
  },
  {
    text: `Evaluate the tone of the Vietnamese message: 'Hay quá ha, hẹn 7 giờ mà 8 giờ rưỡi mới tới!'`,
    option_a: 'Sarcastic and annoyed about the other person arriving 90 minutes late.',
    option_b: 'Genuine excitement thanking the person for arriving on time.',
  },
  {
    text: `What does the Vietnamese student slang 'qua môn trong đường tơ kẽ tóc' mean?`,
    option_a: 'Barely passing a university exam by the thinnest possible margin.',
    option_b: 'Passing an exam by writing answers on a strand of silk hair.',
  },
  {
    text: 'Which AI response better handles a user asking for local food in Da Nang on a rainy day?',
    option_a: 'Recommend warm local comfort dishes like Mì Quảng or Bánh Canh Ruộng, which locals love on rainy days.',
    option_b: 'Recommend eating raw ice cream outdoors to match the cold rain temperature.',
  },
  {
    text: `What does the Vietnamese Gen Z phrase 'over hợp' mean when describing two friends or teammates?`,
    option_a: `Extremely compatible and in sync with each other ('hợp' = compatible, emphasized with 'over').`,
    option_b: 'Working overtime at a factory together.',
  },
  {
    text: `How should an AI interpret the Vietnamese slang 'chữa lành' in modern youth culture?`,
    option_a: 'Emotional self-care, relaxation, or taking a short trip to recharge mental health.',
    option_b: 'Performing emergency surgery in a hospital.',
  },
  {
    text: `In Vietnamese e-commerce reviews, what does 'Giao hàng nhanh như một cơn gió, shop nhiệt tình 10 điểm' express?`,
    option_a: 'Strongly Positive sentiment praising ultra-fast delivery and friendly customer service.',
    option_b: 'A complaint that the package was blown away by a storm.',
  },
  {
    text: `What is the true meaning of the Vietnamese idiom 'Nước đến chân mới nhảy' when advising a student?`,
    option_a: 'Procrastinating until the very last minute before taking action.',
    option_b: 'Jumping into a swimming pool only when water touches your feet.',
  },
  {
    text: `A user asks an AI to explain 'Cà phê sữa đá' in Vietnamese daily life. Which answer is better?`,
    option_a: 'Traditional dark-roast Robusta coffee brewed with a phin filter, sweetened condensed milk, and ice — a daily social ritual.',
    option_b: 'A carbonated energy drink imported from Europe.',
  },
  {
    text: `What does the Vietnamese slang 'tới công chuyện' imply in casual conversation?`,
    option_a: 'Something dramatic, exciting, or troublesome is about to happen.',
    option_b: 'Arriving at the office building for a scheduled meeting.',
  },
  {
    text: `In Central Vietnamese (Da Nang / Hue) dialect, what does the question word 'chi rứa' mean?`,
    option_a: `It means 'What is that?' or 'What is going on?' (equivalent to 'gì thế' in standard Vietnamese).`,
    option_b: 'It is a type of traditional spicy noodle soup.',
  },
  {
    text: `Evaluate the AI response to: 'Bạn ơi check inbox giúp mình nha' in a Vietnamese online shop chat.`,
    option_a: 'Polite customer reminder asking the seller to check their direct messages.',
    option_b: 'A technical error report about an email server crash.',
  },
  {
    text: `What does the Vietnamese phrase 'cơm nhà vẫn là nhất' convey emotionally?`,
    option_a: 'Warm nostalgia and appreciation for home-cooked family meals over restaurant food.',
    option_b: 'A legal rule stating that restaurants must close at dinner time.',
  },
  {
    text: `How should an AI translate the Vietnamese slang 'flex nhẹ' on social media?`,
    option_a: 'Humblebragging or subtly showing off an achievement.',
    option_b: 'Doing light stretching exercises before running.',
  },
  {
    text: `What does 'đỉnh nóc kịch trần' mean in Vietnamese pop culture?`,
    option_a: 'Top-tier, extraordinary, or reaching the absolute peak of excellence.',
    option_b: 'Climbing onto the roof of a tall building.',
  },
  {
    text: `A customer writes: 'Áo đẹp xỉu, vải mát rượi, sẽ ủng hộ shop dài dài!' How should an AI classify this?`,
    option_a: 'High-intent Positive feedback indicating strong satisfaction and repeat purchase intent.',
    option_b: 'Return request due to fabric defects.',
  },
];

function seed() {
  console.log('Resetting DeLabel demo data…');
  db.exec(`
    DELETE FROM payouts;
    DELETE FROM assignments;
    DELETE FROM samples;
    DELETE FROM companies;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);

  const companyResult = db
    .prepare('INSERT INTO companies (name, balance, escrow_balance) VALUES (?, ?, ?)')
    .run('SaigonAI Labs', 10.0, 10.0);
  const companyId = Number(companyResult.lastInsertRowid);
  const insertQuestion = db.prepare(`
    INSERT INTO samples (
      company_id, text, option_a, option_b, mode, is_honeypot,
      honeypot_answer, in_test_pool, status
    ) VALUES (?, ?, ?, ?, NULL, 1, 'A', 1, 'open')
  `);

  const insertAll = db.transaction(() => {
    for (const question of QUALIFICATION_QUESTIONS) {
      insertQuestion.run(companyId, question.text, question.option_a, question.option_b);
    }
  });
  insertAll();

  console.log('Seed complete: SaigonAI Labs (10.0 SOL) and 20 English qualification questions.');
}

seed();
