require('dotenv').config();

const express = require('express');
const session = require('express-session');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { demo, query, hashPassword, verifyPassword } = require('./db');

const app = express();
app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false, limit: '24kb' }));
app.get('/health', async (req, res) => {
  await query('SELECT 1');
  res.json({ status: 'ok' });
});

app.use(session({
  name: 'mywebboard.week14',
  secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 24 * 60 * 60 * 1000 },
}));

const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short',
});
const value = (body, key) => typeof body?.[key] === 'string' ? body[key].trim() : '';
const utcNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

app.use((req, res, next) => {
  res.locals.account = req.session.account || null;
  res.locals.notice = req.session.notice || '';
  if (req.session.notice) delete req.session.notice;
  res.locals.demo = demo;
  res.locals.koreanDate = date => dateFormat.format(new Date(date.replace(' ', 'T') + 'Z'));
  res.set('Cache-Control', 'no-store');
  next();
});

app.route('/users/reg')
  .get((req, res) => res.render('auth', { register: true, error: '' }))
  .post(async (req, res) => {
    const userid = value(req.body, 'userid').toLowerCase();
    const passwd = value(req.body, 'passwd');
    const name = value(req.body, 'name');
    const email = value(req.body, 'email');
    if (!/^[a-z0-9_]{3,20}$/.test(userid) || passwd.length < 8 || passwd.length > 72 ||
        !name || name.length > 40 || email.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return res.status(400).render('auth', { register: true, error: '입력 형식을 확인해 주세요.' });
    }

    try {
      await query('INSERT INTO users (userid, passwd, name, email, reg_date) VALUES (?, ?, ?, ?, ?)',
        [userid, hashPassword(passwd), name, email, utcNow()]);
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY' && ![1555, 2067].includes(error.errcode)) throw error;
      return res.status(409).render('auth', { register: true, error: '이미 사용 중인 아이디입니다.' });
    }
    req.session.notice = '회원가입이 완료되었습니다. 가입한 아이디로 로그인해 주세요.';
    res.redirect(303, '/users/login');
  });

app.route('/users/login')
  .get((req, res) => res.render('auth', { register: false, error: '' }))
  .post(async (req, res) => {
    const userid = value(req.body, 'userid').toLowerCase();
    const password = value(req.body, 'passwd');
    const [user] = userid.length <= 20 && password.length <= 72
      ? await query('SELECT userid, passwd, name FROM users WHERE userid = ?', [userid]) : [];
    if (!user || !password || !verifyPassword(password, user.passwd)) {
      return res.status(401).render('auth', { register: false, error: '아이디 또는 비밀번호가 일치하지 않습니다.' });
    }
    req.session.regenerate(error => {
      if (error) return res.status(500).send('세션을 시작하지 못했습니다.');
      req.session.account = { userid: user.userid, name: user.name };
      req.session.notice = `${user.name}님, 로그인했습니다.`;
     res.redirect(303, '/board/list');
    });
  });

app.get('/users/info', requireLogin, (req, res) => {
  res.type('text/plain').send(`사용자 정보: ${req.session.account.userid} / ${req.session.account.name}`);
});

app.post('/users/logout', (req, res, next) => {
  req.session.destroy(error => {
    if (error) return next(error);
    res.clearCookie('mywebboard.week14');
    res.redirect(303, '/');
  });
});

function requireLogin(req, res, next) {
  if (req.session.account) return next();
  req.session.notice = '이 기능은 로그인 후 사용할 수 있습니다.';
  res.redirect(303, '/users/login');
}

async function listPosts(req, res) {
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM board');
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requested = Number(req.params.page || 0);
  const page = Number.isSafeInteger(requested) ? Math.max(0, Math.min(requested, pageCount - 1)) : 0;
  const posts = await query('SELECT idx, userid, title, hit, reg_date FROM board ORDER BY idx DESC LIMIT ? OFFSET ?',
    [pageSize, page * pageSize]);
  res.render('board', { posts, total, page, pageCount });
}
app.get('/', (req, res) => {
  if (req.session.account) {
    return res.redirect('/board/list');
  }

  return res.redirect('/users/login');
});

app.get(['/board/list', '/board/list/:page'], requireLogin, listPosts);
app.route('/board/write')
  .get(requireLogin, (req, res) => res.render('write', { error: '', subject: '', content: '' }))
  .post(requireLogin, async (req, res) => {
    const subject = value(req.body, 'title');
    const content = value(req.body, 'content');
    if (!subject || subject.length > 120 || !content || content.length > 4000) {
      return res.status(400).render('write', { error: '제목과 본문의 길이를 확인해 주세요.', subject, content });
    }
    const row = await query('INSERT INTO board (userid, title, content, reg_date) VALUES (?, ?, ?, ?)',
      [req.session.account.userid, subject, content, utcNow()]);
    req.session.notice = '게시글이 등록되었습니다.';
    res.redirect(303, '/board/list');
  });

app.get('/board/view/:id', requireLogin, async (req, res) => {
const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(404).send('게시글을 찾을 수 없습니다.');
  const [post] = await query('SELECT idx, userid, title, content, hit, reg_date FROM board WHERE idx = ?', [id]);
  if (!post) return res.status(404).send('게시글을 찾을 수 없습니다.');
  if (post.userid !== req.session.account.userid) {
  await query('UPDATE board SET hit = hit + 1 WHERE idx = ?', [id]);
  post.hit += 1;
}
 const requestedPage = Number(req.query.page ?? 0);
const listPage = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? requestedPage : 0;
res.render('post', { post, listPage });
});

async function loadOwnPost(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(404).send('게시글을 찾을 수 없습니다.');
  }

  const [post] = await query(
    'SELECT idx, title, content FROM board WHERE idx = ? AND userid = ?',
    [id, req.session.account.userid]
  );
  if (!post) {
    return res.status(404).send('수정하거나 삭제할 수 있는 게시글을 찾을 수 없습니다.');
  }

  res.locals.ownPost = post;
  next();
}

app.route('/board/edit/:id')
  .get(requireLogin, loadOwnPost, (req, res) => {
    const post = res.locals.ownPost;
    res.render('write', { editId: post.idx, error: '', subject: post.title, content: post.content });
  })
  .post(requireLogin, loadOwnPost, async (req, res) => {
    const post = res.locals.ownPost;
    const subject = value(req.body, 'title');
    const content = value(req.body, 'content');
    if (!subject || subject.length > 120 || !content || content.length > 4000) {
      return res.status(400).render('write', {
        editId: post.idx, error: '제목과 본문의 길이를 확인해 주세요.', subject, content,
      });
    }
    await query('UPDATE board SET title = ?, content = ? WHERE idx = ? AND userid = ?',
      [subject, content, post.idx, req.session.account.userid]);
    req.session.notice = '게시글이 수정되었습니다.';
    res.redirect(303, '/board/list');
  });

app.post('/board/delete/:id', requireLogin, loadOwnPost, async (req, res) => {
  const result = await query('DELETE FROM board WHERE idx = ? AND userid = ?',
    [res.locals.ownPost.idx, req.session.account.userid]);
  if (!result.affectedRows) return res.status(404).send('게시글을 찾을 수 없습니다.');
  req.session.notice = '게시글이 삭제되었습니다.';
  res.redirect(303, '/board/list');
});

app.use((req, res) => res.status(404).send('페이지를 찾을 수 없습니다.'));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 413) return res.status(413).send('입력 내용이 너무 깁니다.');
  console.error(error.code || error.name);
  res.status(500).send('처리 중 오류가 발생했습니다. 잠시 뒤 다시 시도해 주세요.');
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => console.log(`myWebBoard is listening on ${port}`));
}
module.exports = app;
