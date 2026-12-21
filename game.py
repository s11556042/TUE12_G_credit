"""Game rules and state transitions for 學分大作戰 V2.0."""
from copy import deepcopy
from uuid import uuid4
import random
from questions import COURSES, QUESTION_BANK

class GameError(ValueError):
    pass


def create_game(players, characters=None):
    if not isinstance(players, list) or not 2 <= len(players) <= 3:
        raise GameError('請設定 2～3 位玩家。')
    clean = []
    characters = characters if isinstance(characters, list) else list(range(len(players)))
    if len(characters) != len(players) or any(not isinstance(c, int) or c not in range(4) for c in characters):
        raise GameError('請為每位玩家選擇有效角色。')
    if len(set(characters)) != len(characters):
        raise GameError('每位玩家必須選擇不同角色。')
    for i, player in enumerate(players):
        name = str(player).strip()[:12]
        if not name:
            raise GameError('玩家名稱不可空白。')
        clean.append({'id': i, 'name': name, 'character': characters[i], 'position': -1, 'score': 0, 'turns': 0})
    state = {
        'game_id': uuid4().hex[:10], 'players': clean, 'current_player': 0,
        'phase': 'roll', 'round': 1, 'dice': None, 'steps': None,
        'question': None, 'last_result': None, 'used_by_course': {str(i): [] for i in range(1,25)},
        'finished': False, 'history': []
    }
    return get_state(state)


def get_state(state):
    return deepcopy(state)


def _current(state):
    return state['players'][state['current_player']]


def _draw_question(state, course_id):
    """Pick randomly from the landed course's two cards; recycle that course after both are used."""
    key = str(course_id)
    options = QUESTION_BANK[key]
    used = state['used_by_course'][key]
    available = [q for q in options if q['id'] not in used]
    if not available:
        used.clear()
        available = options[:]
    chosen = random.choice(available)
    used.append(chosen['id'])
    return {k: v for k, v in chosen.items() if k != 'answer'}


def roll_dice(state):
    if state['finished'] or state['phase'] != 'roll':
        raise GameError('目前不是擲骰階段。')
    # Use OS-backed randomness; each face has equal probability.
    dice = random.SystemRandom().randint(1, 6)
    steps = 1 if dice <= 2 else 2 if dice <= 4 else 3
    player = _current(state)
    player['position'] = (player['position'] + steps) % 24
    course_id = player['position'] + 1
    course = COURSES[player['position']]
    question = _draw_question(state, course_id)
    state.update({'dice': dice, 'steps': steps, 'phase': 'answer', 'question': question})
    state['last_result'] = {'player': player['name'], 'dice': dice, 'steps': steps,
                            'course_id': course_id, 'course': course['name']}
    return get_state(state)


def answer_question(state, choice):
    if state['finished'] or state['phase'] != 'answer' or not state['question']:
        raise GameError('目前沒有待回答的題目。')
    if choice not in ['A', 'B', 'C', 'D']:
        raise GameError('請選擇 A、B、C 或 D。')
    qid = state['question']['id']
    full = next(q for q in QUESTION_BANK[str(state['last_result']['course_id'])] if q['id'] == qid)
    correct = choice == full['answer']
    player = _current(state)
    gained = 2 if correct else 0
    bonus = ''
    character = player.get('character', 0)
    course = COURSES[state['last_result']['course_id'] - 1]
    if character == 0 and correct and player['turns'] < 4:
        gained += 1
        bonus = '早鳥打卡：前四回合答對額外 +1 學分'
    elif character == 1 and not correct and course['group'] in ('人文社會', '教育人文', '藝術', '語文'):
        gained = 1
        bonus = '跨領域嗅覺：本題保留 1 學分'
    elif character == 2:
        gained = max(0, gained + (1 if correct else -1))
        bonus = '歐氣加成：答對 +1；答錯本題 -1（最低 0）'
    elif character == 3 and correct and (player['turns'] + 1) % 3 == 0:
        gained += 1
        bonus = '社團人脈：每三回合答對額外 +1 學分'
    player['score'] += gained
    player['turns'] += 1
    state['history'].append({'player': player['name'], 'course': state['last_result']['course'],
                             'question': state['question']['text'], 'choice': choice,
                             'correct': correct, 'gained': gained})
    result = {'correct': correct, 'answer': full['answer'], 'explanation': full.get('explanation',''),
              'gained': gained, 'score': player['score'], 'player': player['name'], 'skill': bonus}
    state['last_result'].update(result)
    state['question'] = None
    if all(p['turns'] >= 12 for p in state['players']):
        state['finished'] = True
        state['phase'] = 'finished'
    else:
        state['current_player'] = (state['current_player'] + 1) % len(state['players'])
        while state['players'][state['current_player']]['turns'] >= 12:
            state['current_player'] = (state['current_player'] + 1) % len(state['players'])
        state['round'] = min(12, min(p['turns'] for p in state['players']) + 1)
        state['phase'] = 'roll'
    state['last_result']['feedback'] = result
    return get_state(state)


def reset_game(state):
    return create_game([p['name'] for p in state['players']], [p.get('character', i) for i, p in enumerate(state['players'])])
