// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();

// 로그인 확인 미들웨어
function checkLogin(req, res, next) {
    if (!req.session.userid) return res.redirect('/users/login');
    next();
}
router.use(checkLogin);

// 라우팅 설정
router.route('/write')
.get((req,res)=>{
    res.render('write', { userid: req.session.userid });
})
.post(async(req,res)=>{
    // 세션에서 로그인 아이디 가져오기, 제목/내용은 body에서 가져오기
    const userid = req.session.userid;
    const { title, content } = req.body;
    if( !userid || !title || !content ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // DB 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 등록
    try{
        let sql = "insert into board values(NULL, ?, ?, ?, 0, now(), '')";
        let [results] = await dbConn.query(sql, [userid, title, content]);
        console.log('글쓰기 성공:', results);
        return res.redirect('/board/list');
    } catch(err){
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});
// 리스트 페이지
router.route('/list{/*page}')  // 선택적 파라메터로 page 값 받기
.get(async (req,res)=>{
    let page = req.params.page || 0; // page가 없으면 0
    // db 연결
    let dbConn = require('../db/dbConnect');
    // 전체 글의 수 확인
    let totalCount = 0; // 전체 글 수
    let pageCount = 5;  // 페이지당 글 수
    let totalPage = 0;  // 전체 페이지 수
    let offset = 0;     // 페이지의 첫 글의 위치
    try{
        let sql = 'select count(*) as cnt from board';  // 전체 레코드 수 조회
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if( page >= totalPage) page = totalPage-1;
        if( page < 0 ) page = 0;
        offset = page * pageCount;
    } catch (err) {
        console.error('전체 글 개수 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
    // 해당 페이지의 글 목록 조회
    try{
        //let sql = `select * from board order by idx desc limit ${offset}, ${pageCount}`;
        let sql = `select idx, userid, title, reg_date, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage} );
    } catch (err){
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

// 글 보기
router.route('/view/:idx')
.get(async (req,res)=>{
    // 글번호 파라메터 받기
    let idx = req.params.idx;

    // db 연결
    let dbConn = require('../db/dbConnect');

    function nl2br(str){
        if( typeof str != 'string') return str;
        return str.replace(/\n/g, '<br>');
    }

    try{
        // 해당 글 불러오기
        let sql = `select * from board where idx = ${idx}`;
        let [rows] = await dbConn.query(sql);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        // 작성자 본인이 아닐 경우 조회수 증가
if (rows[0].userid != req.session.userid) {
    await dbConn.query('update board set hit = hit + 1 where idx = ?', [idx]);
    rows[0].hit++;
}
        // 개행 처리
        rows[0].content = nl2br(rows[0].content);
        return res.render('view', {row: rows[0], loginId: req.session.userid, page: req.query.page || 0});
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        res.status(400).send('글 조회 오류');
    }
});

// 글 수정
router.route('/edit/:idx')
.get( async (req, res)=>{
    let idx = req.params.idx;
    // 글 조회
    // db 연결
    let dbConn = require('../db/dbConnect');

    try{
        // 해당 글 불러오기
        let sql = `select * from board where idx = ${idx}`;
        let [rows] = await dbConn.query(sql);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        return res.render('edit', {row: rows[0]});
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        res.status(400).send('글 조회 오류');
    }
})
.post( async (req, res)=>{
    let idx = req.params.idx;
    // post data 가져오기
    let { userid, title, content } = req.body;
    if( !userid || !title || !content ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // db 연결
    let dbConn = require('../db/dbConnect');

    try{
        // 글 수정 쿼리
        let sql = `update board set title='${title}', content='${content}' where idx = ${idx}`;
        let [results] = await dbConn.query(sql);
        return res.render('edit_res', {error: false});
    } catch(err) {
        console.error('update 쿼리 오류:', err);
        return res.render('edit_res', {error: true});
    }
} );
// 글 수정
// [변경 후] 147~164번 줄
// 글 삭제
router.route('/del/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    let dbConn = require('../db/dbConnect');
    try {
        let [rows] = await dbConn.query('select userid from board where idx = ?', [idx]);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        if( rows[0].userid !== req.session.userid ) {
            return res.status(403).send('삭제 권한이 없습니다.');
        }
        return res.render('del', {idx: idx});
    } catch(err) {
        console.error(`${idx} 번호글 삭제 화면 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
})
.post(async (req, res)=>{
    let idx = req.params.idx;
    let userid = req.session.userid;
    let dbConn = require('../db/dbConnect');
    try{
        let [rows] = await dbConn.query('select userid from board where idx = ?', [idx]);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        if( rows[0].userid !== userid ) {
            return res.status(403).send('삭제 권한이 없습니다.');
        }
        let sql = 'delete from board where idx = ? and userid = ?';
        await dbConn.query(sql, [idx, userid]);
        return res.redirect('/board/list');
    } catch(err) {
        console.error('delete 쿼리 오류:', err);
        return res.render('del_res', {error: true});
    }
});
.post( async (req, res)=>{
    let idx = req.params.idx;
    let userid = req.session.userid;
    let { title, content } = req.body;
    if( !userid || !title || !content ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    let dbConn = require('../db/dbConnect');

    try{
        // 작성자 본인 확인
        let [rows] = await dbConn.query('select userid from board where idx = ?', [idx]);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        if( rows[0].userid !== userid ) {
            return res.status(403).send('수정 권한이 없습니다.');
        }
        // 글 수정 쿼리
        let sql = 'update board set title = ?, content = ? where idx = ? and userid = ?';
        await dbConn.query(sql, [title, content, idx, userid]);
        return res.redirect('/board/list');
    } catch(err) {
        console.error('update 쿼리 오류:', err);
        return res.render('edit_res', {error: true});
    }
});
// 글 삭제
router.route('/del/:idx')
.get((req, res)=>{
    let idx = req.params.idx;
    return res.render('del', {idx: idx});
})
.post(async (req, res)=>{
    let idx = req.params.idx;
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        let sql = `delete from board where idx = ${idx}`;
        let [results] = await dbConn.query(sql);
        return res.render('del_res', { error: false});
    } catch(err) {
        console.error('delet 쿼리 오류:', err);
        return res.render('del_res', {error: true});
    }
});

// 모듈 내보내기
module.exports = router;
