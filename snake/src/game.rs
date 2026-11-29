//! Pure game logic for Snake — no terminal I/O, so it is easy to test.

use std::collections::VecDeque;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Pos {
    pub x: u16,
    pub y: u16,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Dir {
    Up,
    Down,
    Left,
    Right,
}

impl Dir {
    fn opposite(self) -> Dir {
        match self {
            Dir::Up => Dir::Down,
            Dir::Down => Dir::Up,
            Dir::Left => Dir::Right,
            Dir::Right => Dir::Left,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum State {
    Running,
    GameOver,
}

pub struct Game {
    pub width: u16,
    pub height: u16,
    /// Front is the head.
    pub snake: VecDeque<Pos>,
    pub food: Pos,
    pub score: u32,
    pub state: State,
    dir: Dir,
    /// Direction requested for the next tick (prevents 180° turns within one tick).
    next_dir: Dir,
}

impl Game {
    pub fn new(width: u16, height: u16) -> Self {
        assert!(width >= 5 && height >= 3, "board too small");
        let cx = width / 2;
        let cy = height / 2;
        let snake: VecDeque<Pos> = (0..3).map(|i| Pos { x: cx - i, y: cy }).collect();
        let mut game = Game {
            width,
            height,
            snake,
            food: Pos { x: 0, y: 0 },
            score: 0,
            state: State::Running,
            dir: Dir::Right,
            next_dir: Dir::Right,
        };
        game.food = game.random_free_cell(&mut rand::thread_rng()).unwrap();
        game
    }

    pub fn head(&self) -> Pos {
        self.snake[0]
    }

    pub fn turn(&mut self, d: Dir) {
        if d != self.dir.opposite() {
            self.next_dir = d;
        }
    }

    /// Advance the game one step.
    pub fn tick(&mut self) {
        self.tick_with(&mut rand::thread_rng());
    }

    pub fn tick_with<R: rand::Rng>(&mut self, rng: &mut R) {
        if self.state != State::Running {
            return;
        }
        self.dir = self.next_dir;
        let h = self.head();
        let next = match self.dir {
            Dir::Up if h.y > 0 => Pos { x: h.x, y: h.y - 1 },
            Dir::Down if h.y + 1 < self.height => Pos { x: h.x, y: h.y + 1 },
            Dir::Left if h.x > 0 => Pos { x: h.x - 1, y: h.y },
            Dir::Right if h.x + 1 < self.width => Pos { x: h.x + 1, y: h.y },
            _ => {
                self.state = State::GameOver; // hit a wall
                return;
            }
        };

        let eating = next == self.food;
        // The tail moves away this tick unless we grow, so moving into it is allowed.
        let body_len = if eating {
            self.snake.len()
        } else {
            self.snake.len() - 1
        };
        if self.snake.iter().take(body_len).any(|&p| p == next) {
            self.state = State::GameOver;
            return;
        }

        self.snake.push_front(next);
        if eating {
            self.score += 1;
            match self.random_free_cell(rng) {
                Some(f) => self.food = f,
                None => self.state = State::GameOver, // board full: you win
            }
        } else {
            self.snake.pop_back();
        }
    }

    fn random_free_cell<R: rand::Rng>(&self, rng: &mut R) -> Option<Pos> {
        let free: Vec<Pos> = (0..self.height)
            .flat_map(|y| (0..self.width).map(move |x| Pos { x, y }))
            .filter(|p| !self.snake.contains(p))
            .collect();
        if free.is_empty() {
            None
        } else {
            Some(free[rng.gen_range(0..free.len())])
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game() -> Game {
        let mut g = Game::new(10, 5);
        g.food = Pos { x: 0, y: 0 }; // keep food out of the way
        g
    }

    #[test]
    fn moves_right_by_default() {
        let mut g = game();
        let h = g.head();
        g.tick();
        assert_eq!(g.head(), Pos { x: h.x + 1, y: h.y });
        assert_eq!(g.snake.len(), 3);
    }

    #[test]
    fn cannot_reverse() {
        let mut g = game();
        let h = g.head();
        g.turn(Dir::Left);
        g.tick();
        assert_eq!(g.head(), Pos { x: h.x + 1, y: h.y });
    }

    #[test]
    fn eating_grows_and_scores() {
        let mut g = game();
        let h = g.head();
        g.food = Pos { x: h.x + 1, y: h.y };
        g.tick();
        assert_eq!(g.score, 1);
        assert_eq!(g.snake.len(), 4);
        assert!(!g.snake.contains(&g.food));
    }

    #[test]
    fn wall_ends_game() {
        let mut g = game();
        for _ in 0..10 {
            g.tick();
        }
        assert_eq!(g.state, State::GameOver);
    }

    #[test]
    fn self_collision_ends_game() {
        let mut g = game();
        // Grow to length 5, then turn in a tight square.
        for _ in 0..2 {
            let h = g.head();
            g.food = Pos { x: h.x + 1, y: h.y };
            g.tick();
        }
        g.food = Pos { x: 0, y: 0 };
        g.turn(Dir::Down);
        g.tick();
        g.turn(Dir::Left);
        g.tick();
        g.turn(Dir::Up);
        g.tick();
        assert_eq!(g.state, State::GameOver);
    }
}
