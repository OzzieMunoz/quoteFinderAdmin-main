import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

//for Express to get values using POST method
app.use(express.urlencoded({extended:true}));

app.set('trust proxy', 1);
app.use(session({
    secret: 'cst336 csumb',
    resave: false,
    saveUninitialized: true
}));

//setting up database connection pool
const pool = mysql.createPool({
    host: "sh4ob67ph9l80v61.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "w9c7lwn8um1o99yj",
    password: "u3rw8lbcasz2h307",
    database: "pyn5h5u7iu857dd2",
    connectionLimit: 10,
    waitForConnections: true
});

function isAuthenticated(req, res, next){
    if (req.session && req.session.isAuthenticated){
        next();
    } else {
        res.redirect('/login');
    }
}

app.get('/login', (req, res) => {
    res.render('login.ejs', {loginError: ""});
});

app.post('/login', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    let sql = `SELECT *
               FROM users
               WHERE username = ?`;
    const [rows] = await pool.query(sql, [username]);

    let hashedPassword = rows.length > 0 ? rows[0].password : "";
    let match = false;

    if (hashedPassword){
        match = await bcrypt.compare(password, hashedPassword);
    }

    if (match){
        req.session.isAuthenticated = true;
        req.session.fullName = rows[0].firstName + " " + rows[0].lastName;
        res.redirect('/');
    } else {
        res.render('login.ejs', {loginError: "Wrong Credentials"});
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

//routes
app.get('/', isAuthenticated, (req, res) => {
   res.render('home.ejs')
});

app.get('/quotes', isAuthenticated, async(req, res) => {
   let sql = `SELECT quoteId, quote
              FROM quotes`;
   const [quotes] = await pool.query(sql);                     
   res.render('quotes.ejs', {quotes})
});

//displays form to update the quote selected
app.get('/updateQuote', isAuthenticated, async(req, res) => {
    let quoteId = req.query.quoteId;
    let sql = `SELECT *
               FROM quotes
               WHERE quoteId = ?`;
    const [quoteInfo] = await pool.query(sql, [quoteId]);
    
    let sqlAuthors = `SELECT authorId, firstName, lastName
                      FROM authors`;
    const [authors] = await pool.query(sqlAuthors);   
                  
    res.render('updateQuote.ejs', {quoteInfo, authors})
});

//displays form to update a specific author
app.get('/updateAuthor', isAuthenticated, async(req, res) => {
   let authorId = req.query.id;
   let sql = `SELECT *,
              DATE_FORMAT(dob,'%Y-%m-%d') ISOdob,
              DATE_FORMAT(dod,'%Y-%m-%d') ISOdod
              FROM authors
              WHERE authorId = ?`;
   const [authorInfo] = await pool.query(sql, [authorId]);          
   res.render('updateAuthor.ejs', {authorInfo});
});

app.post('/updateAuthor', isAuthenticated, async(req, res) => {
    let authorId = req.body.authorId;
    let fName = req.body.fn;
    let lName = req.body.ln;
    let sql = `UPDATE authors
               SET firstName = ?,
                   lastName = ?
               WHERE authorId = ?`
    let sqlParams = [fName, lName, authorId];
    const [row] = await pool.query(sql, sqlParams);  
    res.redirect('/authors'); //displays the list of authors
});

app.get('/authors', isAuthenticated, async(req, res) => {
   let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;
    const [authors] = await pool.query(sql);           
    res.render('authors.ejs', {authors})
});


//Displays form to add a new quote
app.get('/addQuote', isAuthenticated, async(req, res) => {
   let sqlAuthors = `SELECT authorId, firstName, lastName
                     FROM authors
                     ORDER BY lastName`;
   const [authors] = await pool.query(sqlAuthors);

   let sqlCategories = `SELECT DISTINCT category
                        FROM quotes
                        ORDER BY category`;
   const [categories] = await pool.query(sqlCategories);

   res.render('addQuote.ejs', {authors, categories});
});


app.post('/addQuote', isAuthenticated, async(req, res) => {

   let quote = req.body.quote;
   let authorId = req.body.authorId;
   let category = req.body.category;

   let sql = `INSERT INTO quotes
              (quote, authorId, category)
              VALUES (?, ?, ?)`;
   let sqlParams = [quote, authorId, category];
   const [rows] = await pool.query(sql, sqlParams);

   let sqlAuthors = `SELECT authorId, firstName, lastName
                     FROM authors
                     ORDER BY lastName`;
   const [authors] = await pool.query(sqlAuthors);

   let sqlCategories = `SELECT DISTINCT category
                        FROM quotes
                        ORDER BY category`;
   const [categories] = await pool.query(sqlCategories);

   res.render('addQuote.ejs', {authors, categories});
});

//Displays form to add a new author
app.get('/addAuthor', isAuthenticated, (req, res) => {
   res.render('addAuthor.ejs')
});

//Stores author data into the database
app.post('/addAuthor', isAuthenticated, async (req, res) => {
    let firstName = req.body.fn;
    let lastName = req.body.ln;
    let sql = `INSERT INTO authors
                (firstName, lastName)
                VALUES (?, ?)`;
    let sqlParams = [firstName, lastName];  
    const [rows] = await pool.query(sql, sqlParams);       
    res.render('addAuthor.ejs')
});

app.get("/dbTest", isAuthenticated, async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest

app.listen(3000, ()=>{
    console.log("Express server running")
})
