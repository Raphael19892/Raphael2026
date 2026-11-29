mod game;

use std::io::{self, Write};
use std::time::{Duration, Instant};

use crossterm::{
    cursor,
    event::{self, Event, KeyCode, KeyEventKind},
    execute, queue,
    style::{Color, Print, ResetColor, SetForegroundColor},
    terminal::{self, ClearType},
};
use game::{Dir, Game, State};

const WIDTH: u16 = 30;
const HEIGHT: u16 = 15;

fn main() -> io::Result<()> {
    let mut out = io::stdout();
    terminal::enable_raw_mode()?;
    execute!(out, terminal::EnterAlternateScreen, cursor::Hide)?;

    let result = run(&mut out);

    execute!(out, cursor::Show, terminal::LeaveAlternateScreen)?;
    terminal::disable_raw_mode()?;

    match result {
        Ok(score) => println!("Game over! Score: {score}"),
        Err(e) => eprintln!("Error: {e}"),
    }
    Ok(())
}

fn run(out: &mut impl Write) -> io::Result<u32> {
    let mut game = Game::new(WIDTH, HEIGHT);
    let mut last_tick = Instant::now();

    loop {
        // Speed up as the score grows.
        let tick = Duration::from_millis(150u64.saturating_sub(game.score as u64 * 5).max(60));
        let timeout = tick.saturating_sub(last_tick.elapsed());

        if event::poll(timeout)?
            && let Event::Key(k) = event::read()?
        {
            if k.kind != KeyEventKind::Press {
                continue;
            }
            match k.code {
                KeyCode::Up | KeyCode::Char('w') => game.turn(Dir::Up),
                KeyCode::Down | KeyCode::Char('s') => game.turn(Dir::Down),
                KeyCode::Left | KeyCode::Char('a') => game.turn(Dir::Left),
                KeyCode::Right | KeyCode::Char('d') => game.turn(Dir::Right),
                KeyCode::Char('r') if game.state == State::GameOver => {
                    game = Game::new(WIDTH, HEIGHT)
                }
                KeyCode::Char('q') | KeyCode::Esc => return Ok(game.score),
                _ => {}
            }
        }

        if last_tick.elapsed() >= tick {
            game.tick();
            last_tick = Instant::now();
        }
        draw(out, &game)?;
    }
}

fn draw(out: &mut impl Write, g: &Game) -> io::Result<()> {
    queue!(out, cursor::MoveTo(0, 0), terminal::Clear(ClearType::All))?;

    // Border (each cell is 2 chars wide so it looks square).
    let border = "#".repeat((g.width as usize + 1) * 2);
    queue!(out, SetForegroundColor(Color::DarkGrey), Print(&border))?;
    for y in 0..g.height {
        queue!(out, cursor::MoveTo(0, y + 1), Print("#"))?;
        queue!(out, cursor::MoveTo(g.width * 2 + 1, y + 1), Print("#"))?;
    }
    queue!(out, cursor::MoveTo(0, g.height + 1), Print(&border))?;

    queue!(
        out,
        cursor::MoveTo(g.food.x * 2 + 1, g.food.y + 1),
        SetForegroundColor(Color::Red),
        Print("●")
    )?;

    for (i, p) in g.snake.iter().enumerate() {
        let (color, glyph) = if i == 0 {
            (Color::Yellow, "██")
        } else {
            (Color::Green, "▓▓")
        };
        queue!(
            out,
            cursor::MoveTo(p.x * 2 + 1, p.y + 1),
            SetForegroundColor(color),
            Print(glyph)
        )?;
    }

    queue!(
        out,
        ResetColor,
        cursor::MoveTo(0, g.height + 3),
        Print(format!(
            "Score: {}   arrows/WASD to move, q to quit",
            g.score
        ))
    )?;
    if g.state == State::GameOver {
        queue!(
            out,
            cursor::MoveTo(0, g.height + 4),
            SetForegroundColor(Color::Red),
            Print("GAME OVER — press r to restart or q to quit"),
            ResetColor
        )?;
    }
    out.flush()
}
