import {CallSession} from '../src/dialogue/session.ts'
import {harbourHearthSchedule} from '../src/fixtures/harbour-hearth.ts'

const el = id => document.getElementById(id)
const input = document.querySelector('input')
const log = el('log')
const send = document.querySelector('.send')
let session

function message(name, line) {
  const block = document.createElement('div')
  block.className = name === 'Jamie · You' ? 'msg you' : 'msg'
  const label = document.createElement('b')
  label.textContent = name
  const body = document.createElement('p')
  body.textContent = line
  block.append(label,body)
  log.append(block)
}

function render() {
  const {pending,outcome} = session.preview()
  const ended = session.hasEnded()
  const slot = harbourHearthSchedule.slots.find(item => item.id === pending?.slotId)
  const proposed = slot?.available && !ended
  el('status').textContent = outcome.achieved ? 'Shift confirmed' : ended ? 'Shift unchanged' : proposed ? 'Proposed shift' : 'Your current shift'
  const format = time => {
    const hour = Number(time.split(':')[0])
    return (hour % 12 || 12) + (hour < 12 ? ' AM' : ' PM')
  }
  el('hours').textContent = proposed || outcome.achieved
    ? slot.weekday + ' · ' + format(slot.start) + ' – ' + format(slot.end)
    : 'Saturday · 9 AM – 5 PM'
  el('controls').hidden = ended
  el('retry').hidden = !ended
  el('options').replaceChildren()
  if (!ended) {
    const change = 'Could I change my Saturday shift?'
    const late = 'Sunday, 1 PM to 9 PM.'
    const replies = outcome.achieved ? ['Goodbye.'] : proposed
      ? [pending.start === '13:00' ? 'Sunday, 10 AM to 6 PM.' : late,'Yes, please.','Please say those times again.']
      : [change,log.childElementCount === 1 ? 'Help me phrase my request in English.' : late]
    for (const line of replies) {
      const b = document.createElement('button')
      b.textContent = line
      b.onclick = () => reply(line)
      el('options').append(b)
    }
  }
  input.value = ''
  send.disabled = true
  log.scrollTop = log.scrollHeight
  if (ended) {
    const recap = [...log.children].find(item => item.firstChild.textContent === "Call recap")
    log.scrollTop = recap.offsetTop - log.offsetTop - 8
  }
}

function reply(line) {
  if (!line || session.hasEnded()) return
  message('Jamie · You',line)
  message('Riley',session.say(line))
  if (session.hasEnded()) {
    const {coaching,recap} = session.result()
    message('Call recap',recap)
    if (coaching.suggestion && coaching.suggestion !== coaching.original)
      message('A phrase to try',coaching.suggestion)
  }
  render()
}
function start() {
  session = new CallSession(harbourHearthSchedule,'voice')
  log.replaceChildren()
  message('Riley',session.start())
  render()
}
input.oninput = () => send.disabled = !input.value.trim()
document.querySelector('form').onsubmit = e => {
  e.preventDefault()
  reply(input.value.trim())
  if (!session.hasEnded()) input.focus()
}
el('reset').onclick = el('retry').onclick = start
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => el(b.dataset.open).showModal()
for (const b of document.querySelectorAll('.close')) b.onclick = () => b.closest('dialog').close()
start()
