document.addEventListener('DOMContentLoaded', () => {

    // --- CONFIGURATION ---
    const GRID_SIZE = 20;
    const INITIAL_SPEED = 200; // ms per tick

    // --- DOM ELEMENTS ---
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('score');
    const highScoreEl = document.getElementById('high-score');
    const finalScoreEl = document.getElementById('final-score');
    const startBtn = document.getElementById('start-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const restartBtn = document.getElementById('restart-btn');
    const gameOverEl = document.getElementById('game-over');
    
    // Adjust canvas resolution
    canvas.width = canvas.height = GRID_SIZE * (canvas.clientWidth / GRID_SIZE);
    const CELL_SIZE = canvas.width / GRID_SIZE;

    // --- GAME STATE ---
    let game;

    class Game {
        constructor() {
            this.snake = new Snake();
            this.food = new Food(this.snake.body);
            this.input = new InputHandler();
            this.score = 0;
            this.highScore = localStorage.getItem('snakeHighScore') || 0;
            this.speed = INITIAL_SPEED;
            this.gameState = 'start'; // 'start', 'playing', 'paused', 'over'
            this.lastUpdateTime = 0;
            this.animationFrameId = null;

            this.updateUI();
            this.initControls();
        }

        initControls() {
            startBtn.disabled = false;
            pauseBtn.disabled = true;
            restartBtn.disabled = true;
            gameOverEl.classList.add('hidden');
        }

        startGame() {
            if (this.gameState !== 'start') return;
            this.gameState = 'playing';
            startBtn.disabled = true;
            pauseBtn.disabled = false;
            restartBtn.disabled = true;
            canvas.focus();
            this.gameLoop(0);
        }
        
        pauseGame() {
            if (this.gameState === 'playing') {
                this.gameState = 'paused';
                pauseBtn.textContent = 'Resume';
                cancelAnimationFrame(this.animationFrameId);
            } else if (this.gameState === 'paused') {
                this.gameState = 'playing';
                pauseBtn.textContent = 'Pause';
                this.lastUpdateTime = performance.now(); // Prevents large jump
                this.gameLoop();
            }
        }
        
        restartGame() {
            if (this.animationFrameId) {
                cancelAnimationFrame(this.animationFrameId);
            }
            game = new Game(); // Re-initialize the entire game
            game.updateUI();
        }

        gameOver() {
            this.gameState = 'over';
            cancelAnimationFrame(this.animationFrameId);
            gameOverEl.classList.remove('hidden');
            finalScoreEl.textContent = this.score;
            pauseBtn.disabled = true;
            restartBtn.disabled = false;
        }
        
        gameLoop(currentTime) {
            this.animationFrameId = requestAnimationFrame(this.gameLoop.bind(this));

            const secondsSinceLastUpdate = (currentTime - this.lastUpdateTime);
            if (secondsSinceLastUpdate < this.speed) {
                return;
            }

            this.lastUpdateTime = currentTime;
            this.update();
            this.draw();
        }

        update() {
            // Update snake direction based on buffered input
            this.snake.setDirection(this.input.getDirection());
            this.snake.move();

            // Check for food collision
            if (this.snake.getHead().x === this.food.x && this.snake.getHead().y === this.food.y) {
                this.snake.grow();
                this.score++;
                if (this.score > this.highScore) {
                    this.highScore = this.score;
                    localStorage.setItem('snakeHighScore', this.highScore);
                }
                this.food.spawn(this.snake.body);
                this.updateUI();
            }

            // Check for wall or self collision
            if (this.checkCollision()) {
                this.gameOver();
            }
        }

        checkCollision() {
            const head = this.snake.getHead();
            // Wall collision
            if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
                return true;
            }
            // Self collision
            return this.snake.checkSelfCollision();
        }

        draw() {
            // Clear canvas
            ctx.fillStyle = '#2c2c2c';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Draw food
            this.food.draw();
            // Draw snake
            this.snake.draw(); // Pass direction for face orientation
        }

        updateUI() {
            scoreEl.textContent = this.score;
            highScoreEl.textContent = this.highScore;
        }
    }

    class Snake {
        constructor() {
            // Initial snake position in the center
            this.body = [{ x: 10, y: 10 }];
            this.direction = { x: 0, y: 0 }; // No movement initially
            this.nextDirection = { x: 0, y: 0 };
        }

        getHead() {
            return this.body[0];
        }

        setDirection(newDirection) {
            // Prevent 180-degree reversal if snake is longer than 1
            const isOpposite = this.body.length > 1 &&
                               newDirection.x === -this.direction.x &&
                               newDirection.y === -this.direction.y;

            if (!isOpposite) {
                this.nextDirection = newDirection;
            }
        }

        move() {
            this.direction = this.nextDirection;
            const head = this.getHead();
            const newHead = { x: head.x + this.direction.x, y: head.y + this.direction.y };

            // Add the new head to the front of the body
            this.body.unshift(newHead);
            // Remove the tail
            this.body.pop();
        }

        grow() {
            // To grow, we just add a new head without removing the tail.
            const head = this.getHead();
            const newHead = { x: head.x + this.direction.x, y: head.y + this.direction.y };
            this.body.unshift(newHead);
        }

        checkSelfCollision() {
            const head = this.getHead();
            // Start checking from the second segment (index 1)
            for (let i = 1; i < this.body.length; i++) {
                if (head.x === this.body[i].x && head.y === this.body[i].y) {
                    return true;
                }
            }
            return false;
        }

        draw() {
            // Draw body segments first
            this.body.forEach((segment, index) => {
                // Head is slightly different color
                ctx.fillStyle = index === 0 ? '#66bb6a' : '#4CAF50';
                ctx.fillRect(segment.x * CELL_SIZE, segment.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
            });
            
            // Draw the face on the head
            const head = this.getHead();
            const headX = head.x * CELL_SIZE;
            const headY = head.y * CELL_SIZE;
            const eyeSize = CELL_SIZE / 5;
            const eyeOffset1 = CELL_SIZE / 4;
            const eyeOffset2 = CELL_SIZE - eyeOffset1;

            ctx.fillStyle = 'black';

            // Determine eye position based on direction
            if (this.direction.y === -1) { // Up
                ctx.beginPath();
                ctx.arc(headX + eyeOffset1, headY + eyeOffset1, eyeSize, 0, Math.PI * 2);
                ctx.arc(headX + eyeOffset2, headY + eyeOffset1, eyeSize, 0, Math.PI * 2);
                ctx.fill();
            } else if (this.direction.y === 1) { // Down
                ctx.beginPath();
                ctx.arc(headX + eyeOffset1, headY + eyeOffset2, eyeSize, 0, Math.PI * 2);
                ctx.arc(headX + eyeOffset2, headY + eyeOffset2, eyeSize, 0, Math.PI * 2);
                ctx.fill();
            } else if (this.direction.x === -1) { // Left
                ctx.beginPath();
                ctx.arc(headX + eyeOffset1, headY + eyeOffset1, eyeSize, 0, Math.PI * 2);
                ctx.arc(headX + eyeOffset1, headY + eyeOffset2, eyeSize, 0, Math.PI * 2);
                ctx.fill();
            } else { // Right (or initial state)
                ctx.beginPath();
                ctx.arc(headX + eyeOffset2, headY + eyeOffset1, eyeSize, 0, Math.PI * 2);
                ctx.arc(headX + eyeOffset2, headY + eyeOffset2, eyeSize, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    class Food {
        constructor(snakeBody) {
            this.spawn(snakeBody);
        }

        spawn(snakeBody) {
            let position;
            // Keep generating a new position until it's not on the snake
            do {
                position = {
                    x: Math.floor(Math.random() * GRID_SIZE),
                    y: Math.floor(Math.random() * GRID_SIZE),
                };
            } while (snakeBody.some(segment => segment.x === position.x && segment.y === position.y));
            
            this.x = position.x;
            this.y = position.y;
        }

        draw() {
            ctx.fillStyle = '#f44336';
            ctx.fillRect(this.x * CELL_SIZE, this.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
        }
    }

    class InputHandler {
        constructor() {
            this.direction = { x: 1, y: 0 }; // Start by moving right
            document.addEventListener('keydown', e => this.handleKeyDown(e));
        }

        handleKeyDown(e) {
            switch(e.key) {
                case 'ArrowUp': case 'w': this.direction = { x: 0, y: -1 }; break;
                case 'ArrowDown': case 's': this.direction = { x: 0, y: 1 }; break;
                case 'ArrowLeft': case 'a': this.direction = { x: -1, y: 0 }; break;
                case 'ArrowRight': case 'd': this.direction = { x: 1, y: 0 }; break;
            }
        }

        getDirection() {
            return this.direction;
        }
    }
    
    // --- EVENT LISTENERS ---
    startBtn.addEventListener('click', () => game.startGame());
    pauseBtn.addEventListener('click', () => game.pauseGame());
    restartBtn.addEventListener('click', () => game.restartGame());

    // --- INITIALIZE GAME ---
    game = new Game();
});

