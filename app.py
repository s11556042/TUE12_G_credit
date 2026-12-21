from flask import Flask, jsonify, render_template, request
from game import GameError, create_game, get_state, roll_dice, answer_question, reset_game, use_skill

app = Flask(__name__)
GAMES = {}

@app.get('/')
def index():
    return render_template('index.html')

@app.post('/api/game')
def new_game():
    data = request.get_json(force=True)
    try:
        state = create_game(data.get('players', []), data.get('characters'))
        GAMES[state['game_id']] = state
        return jsonify(state)
    except GameError as exc:
        return jsonify({'error': str(exc)}), 400

@app.get('/api/game/<game_id>')
def game_state(game_id):
    if game_id not in GAMES:
        return jsonify({'error': '找不到這場遊戲'}), 404
    return jsonify(get_state(GAMES[game_id]))

@app.post('/api/game/<game_id>/roll')
def roll(game_id):
    if game_id not in GAMES:
        return jsonify({'error': '找不到這場遊戲'}), 404
    try:
        return jsonify(roll_dice(GAMES[game_id]))
    except GameError as exc:
        return jsonify({'error': str(exc)}), 400

@app.post('/api/game/<game_id>/answer')
def answer(game_id):
    if game_id not in GAMES:
        return jsonify({'error': '找不到這場遊戲'}), 404
    try:
        data = request.get_json(force=True)
        return jsonify(answer_question(GAMES[game_id], data.get('choice')))
    except GameError as exc:
        return jsonify({'error': str(exc)}), 400

@app.post('/api/game/<game_id>/skill')
def skill(game_id):
    if game_id not in GAMES:
        return jsonify({'error': '找不到這場遊戲'}), 404
    try:
        data = request.get_json(force=True)
        return jsonify(use_skill(GAMES[game_id], data.get('card_index'), data.get('target'), data.get('direction', 1)))
    except GameError as exc:
        return jsonify({'error': str(exc)}), 400

@app.post('/api/game/<game_id>/reset')
def reset(game_id):
    if game_id not in GAMES:
        return jsonify({'error': '找不到這場遊戲'}), 404
    try:
        state = reset_game(GAMES[game_id])
        GAMES.pop(game_id, None)
        GAMES[state['game_id']] = state
        return jsonify(state)
    except GameError as exc:
        return jsonify({'error': str(exc)}), 400

@app.get('/health')
def health():
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
