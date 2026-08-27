import express from "express";
import bodyParser from "body-parser";
import pg from "pg";

  const db = new pg.Client({
    user: "postgres",
    host: "localhost",
    database: "WEBD_1",
    password: "0211",
    port:  1234,
  });


const app = express();
const port = 3000;

db.connect();


  
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

app.get("/", async (req, res) => {
  //Write your code here.
  const result = await db.query("select country_code from visited_countries");
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
