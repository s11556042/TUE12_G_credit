"""Game rules and state transitions for 學分大作戰 V2.0."""
from copy import deepcopy
from uuid import uuid4
import random
from questions import COURSES, QUESTION_BANK

class GameError(ValueError):
    pass

RECENT_QUESTION = {}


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
        skill_names = ['預習筆記', '微調課表', '孤注一擲', '揪團修課']
        skill_desc = ['作答前排除一個錯誤選項。', '擲骰落點前後移動一格。', '本題答對 +2 額外學分；答錯扣 1（最低 0）。', '答對時指定同桌夥伴獲得 1 學分。']
        card = {'name': skill_names[characters[i]], 'description': skill_desc[characters[i]], 'used': False}
        clean.append({'id': i, 'name': name, 'character': characters[i], 'position': -1, 'score': 0, 'turns': 0, 'skill_cards': [dict(card), dict(card)], 'skill_effect': None})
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
    recent = RECENT_QUESTION.get(key)
    fresh = [q for q in available if q['id'] != recent] or available
    chosen = random.SystemRandom().choice(fresh)
    used.append(chosen['id'])
    RECENT_QUESTION[key] = chosen['id']
    displayed = {k: v for k, v in chosen.items() if k != 'answer'}
    values = list(displayed['options'].values())
    random.SystemRandom().shuffle(values)
    displayed['options'] = dict(zip('ABCD', values))
    return displayed


def roll_dice(state):
    if state['finished'] or state['phase'] != 'roll':
        raise GameError('目前不是擲骰階段。')
    # Use OS-backed randomness; each face has equal probability.
    dice = random.SystemRandom().randint(1, 6)
    steps = 1 if dice <= 2 else 2 if dice <= 4 else 3
    player = _current(state)
    if player.get('skill_effect') == 'adjust_next':
        delta = player.pop('skill_delta', 1)
        steps = max(1, min(3, steps + delta))
        player['skill_effect'] = None
    player['position'] = (player['position'] + steps) % 24
    course_id = player['position'] + 1
    course = COURSES[player['position']]
    question = _draw_question(state, course_id)
    state.update({'dice': dice, 'steps': steps, 'phase': 'answer', 'question': question})
    state['last_result'] = {'player': player['name'], 'dice': dice, 'steps': steps,
                            'course_id': course_id, 'course': course['name']}
    return get_state(state)


def use_skill(state, card_index, target=None, direction=1):
    if state['finished'] or state['phase'] not in ('roll', 'answer'):
        raise GameError('目前不能使用技能卡。')
    player = _current(state)
    cards = player.get('skill_cards', [])
    if not isinstance(card_index, int) or card_index not in range(len(cards)) or cards[card_index]['used']:
        raise GameError('這張技能卡已使用或不存在。')
    character = player['character']
    if character == 0 and state['phase'] != 'answer': raise GameError('預習筆記需在題目出現後使用。')
    if character == 1 and state['phase'] != 'answer': raise GameError('微調課表需在擲骰抵達後使用。')
    if character in (2, 3) and state['phase'] != 'answer': raise GameError('此技能需在作答前使用。')
    cards[card_index]['used'] = True
    if character == 0:
        full = next(q for q in QUESTION_BANK[str(state['last_result']['course_id'])] if q['id'] == state['question']['id'])
        right_text = full['options'][full['answer']]
        wrong = [k for k, value in state['question']['options'].items() if value != right_text]
        removed = random.choice(wrong)
        state['question']['eliminated'] = [removed]
    elif character == 1:
        step_delta = 1 if direction >= 0 else -1
        pos = (player['position'] + step_delta) % 24
        player['position'] = pos
        course = COURSES[pos]
        state['last_result'].update({'course_id': pos + 1, 'course': course['name']})
        state['question'] = _draw_question(state, pos + 1)
    elif character == 2:
        player['skill_effect'] = 'all_in'
    else:
        others = [p for p in state['players'] if p['id'] != player['id']]
        chosen = next((p for p in others if p['id'] == target), others[0] if others else None)
        player['skill_effect'] = 'study_buddy'
        player['skill_target'] = chosen['id'] if chosen else None
    return get_state(state)


def answer_question(state, choice):
    if state['finished'] or state['phase'] != 'answer' or not state['question']:
        raise GameError('目前沒有待回答的題目。')
    if choice not in ['A', 'B', 'C', 'D']:
        raise GameError('請選擇 A、B、C 或 D。')
    qid = state['question']['id']
    full = next(q for q in QUESTION_BANK[str(state['last_result']['course_id'])] if q['id'] == qid)
    correct = state['question']['options'][choice] == full['options'][full['answer']]
    player = _current(state)
    gained = 2 if correct else 0
    bonus = ''
    character = player.get('character', 0)
    course = COURSES[state['last_result']['course_id'] - 1]
    effect = player.pop('skill_effect', None)
    if effect == 'all_in':
        gained = max(0, gained + (2 if correct else -1)); bonus = '孤注一擲技能卡生效'
    elif effect == 'study_buddy' and correct:
        buddy = next((p for p in state['players'] if p['id'] == player.get('skill_target')), None)
        if buddy: buddy['score'] += 1
        bonus = '揪團修課：同修夥伴 +1 學分'
    player.pop('skill_target', None)
    player['score'] += gained
    player['turns'] += 1
    state['history'].append({'player': player['name'], 'course': state['last_result']['course'],
                             'question': state['question']['text'], 'choice': choice,
                             'correct': correct, 'gained': gained})
    shown_answer = next(k for k, value in state['question']['options'].items() if value == full['options'][full['answer']])
    result = {'correct': correct, 'answer': shown_answer, 'explanation': full.get('explanation',''),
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
