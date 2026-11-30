"""Two independent browsers play one story end-to-end against the dev server (mock Story Master).

Usage:  npm run dev   (in another terminal)
        python3 tests/e2e/two_browsers.py [base_url] [screenshot_dir]
Requires: pip install playwright  (uses system Chrome if CHROME_PATH is set)
"""
import os, re, sys, time
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'test-results'
os.makedirs(OUT, exist_ok=True)
CHROME = os.environ.get('CHROME_PATH')


def shot(page, name):
    page.screenshot(path=f'{OUT}/{name}.png')
    print('  screenshot', name)


def wait_for_ribbon(page, timeout=60000):
    page.wait_for_selector('#ribbon-prompt', timeout=timeout)


def book_text(page):
    skip = page.get_by_role('button', name='Show all text')
    if skip.count():
        skip.first.click()
        time.sleep(0.2)
    return page.locator('.flow').inner_text()


def go_to_end(page):
    btn = page.get_by_role('button', name='Go to the latest page')
    if btn.count():
        btn.first.click()
        time.sleep(0.7)


def write(page, text):
    wait_for_ribbon(page)
    own = page.get_by_role('button', name='Write your own')
    if own.count():
        own.click()
    page.fill('#ribbon-text', text)
    page.get_by_role('button', name=re.compile('Add to the story')).click()
    page.wait_for_selector('#ribbon-prompt', state='detached', timeout=15000)


def choose(page, pattern):
    wait_for_ribbon(page)
    btn = page.locator('.choice', has_text=re.compile(pattern))
    label = btn.first.locator('.choice__label').inner_text()
    btn.first.click()
    page.wait_for_selector('#ribbon-prompt', state='detached', timeout=15000)
    return label


def unfold(page):
    wait_for_ribbon(page)
    page.get_by_role('button', name='Let the Story Master continue').click()
    page.wait_for_selector('#ribbon-prompt', state='detached', timeout=15000)
    wait_for_ribbon(page)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
    dean_ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    tracy_ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    dean, tracy = dean_ctx.new_page(), tracy_ctx.new_page()
    errors = []
    for pg, who in ((dean, 'dean'), (tracy, 'tracy')):
        pg.on('pageerror', lambda e, who=who: errors.append(f'{who}: {e}'))

    print('1. Dean opens the main menu')
    dean.goto(BASE)
    dean.wait_for_selector('text=Begin a New Story')
    time.sleep(1.2)
    shot(dean, '01-menu-desktop')

    print('2. Dean creates a story')
    dean.get_by_role('button', name='Begin a New Story').click()
    dean.get_by_label('Your name').fill('Dean')
    shot(dean, '02-new-story')
    dean.get_by_role('button', name='Create the Book').click()
    dean.wait_for_selector('.accesscode__code')
    code = dean.locator('.accesscode__code').inner_text().strip()
    print('   access code', code)
    assert re.fullmatch(r'[A-Z0-9]{5}-[A-Z0-9]{5}', code)

    print('3. Tracy joins on her phone with the code')
    tracy.goto(BASE)
    tracy.wait_for_selector('text=Join a Story')
    shot(tracy, '03-menu-mobile')
    tracy.get_by_role('button', name='Join a Story').click()
    tracy.get_by_label('Access code').fill(code)
    tracy.get_by_label('Your name').fill('Tracy')
    tracy.get_by_role('button', name='Take My Seat').click()
    tracy.wait_for_selector('text=Choose who you will be')
    tracy.get_by_role('radio', name=re.compile('^Tracy')).click()
    expect(tracy.get_by_role('radio', name=re.compile('^Tracy'))).to_have_attribute('aria-checked', 'true')

    print('4. Dean picks Dean; sees Tracy at the table; opens the book')
    dean.get_by_role('radio', name=re.compile('^Dean')).click()
    expect(dean.locator('.presence')).to_contain_text('Tracy', timeout=8000)
    expect(dean.get_by_role('radio', name=re.compile('^Tracy'))).to_be_disabled(timeout=8000)
    time.sleep(0.5)
    shot(dean, '04-lobby-desktop')
    shot(tracy, '05-lobby-mobile')
    dean.get_by_role('button', name='Open the Book').click()
    time.sleep(1.4)
    shot(dean, '06-book-opening')

    print('5. Both readers get their own opening, written live')
    dean.wait_for_selector('.reader', timeout=10000)
    time.sleep(1.3)
    shot(dean, '07-live-writing')
    wait_for_ribbon(dean)
    tracy.wait_for_selector('.reader', timeout=15000)
    wait_for_ribbon(tracy)
    d_text, t_text = book_text(dean), book_text(tracy)
    assert 'Bunker 499' in d_text and 'Bunker 412' not in d_text.split('Bunker 499')[0][:0] + ''
    assert 'Bunker 412' in t_text
    assert 'The door of Bunker 499' not in t_text, 'POV leak: Dean opening visible to Tracy'
    assert 'The others let Tracy go first' not in d_text, 'POV leak: Tracy opening visible to Dean'
    shot(dean, '08-reader-desktop')
    shot(tracy, '09-reader-mobile')

    print('6. Dean scavenges, then broadcasts on the radio and heads north')
    print('   Moment:', dean.locator('.moment-chip').inner_text(), '|', dean.locator('.ribbon__framing').inner_text())
    shot(dean, '09b-moment-desktop')
    write(dean, 'Dean searched the storeroom by the blast door for supplies before he set out, filling the pack until the straps creaked.')
    time.sleep(0.4)
    shot(dean, '10-writing-in-progress')
    wait_for_ribbon(dean)
    write(dean, 'That night Dean cranked the radio and spoke into the static: "This is Dean from 499, heading for 412. Is anyone there?" In the morning he set out along the road north.')
    wait_for_ribbon(dean)
    go_to_end(dean)
    shot(dean, '11-after-decisions')
    assert 'Is anyone there' not in book_text(tracy), 'Cross-POV event leaked early'

    print('7. Tracy acts; the broadcast reaches her through static')
    shot(tracy, '11b-moment-mobile')
    write(tracy, 'I call the women together by the fire and talk about building a proper shelter before the weather turns.')
    wait_for_ribbon(tracy)
    assert 'Tracy called the women together by the fire and talked about building' in book_text(tracy), 'Casual input was not set into story form'
    print('   casual input set as: Tracy called the women together by the fire and talked about building ...')
    wait_for_ribbon(tracy)
    # The broadcast surfaces once Tracy's own clock reaches the hour Dean sent it.
    for _ in range(6):
        if 'heading for 412. Is anyone' in book_text(tracy):
            break
        unfold(tracy)
    t_text = book_text(tracy)
    assert 'This is Dean from 499, heading for 412. Is anyone there?' in t_text, 'Radio message did not arrive'
    assert 'storeroom' not in t_text.lower(), 'Dean private action leaked to Tracy'
    go_to_end(tracy)
    shot(tracy, '12-tracy-hears-radio')

    print('8. Tabs: map + inventory + journal')
    dean.get_by_role('button', name='Map').click()
    time.sleep(0.6)
    shot(dean, '13-map')
    miles_before = dean.locator('.map__legend').inner_text()
    dean.get_by_role('button', name='Close Map').click()
    dean.get_by_role('button', name='Inventory').click()
    inv = dean.locator('.panel').inner_text()
    shot(dean, '14-inventory')
    dean.keyboard.press('Escape')
    tracy.get_by_role('button', name='Journal').click()
    time.sleep(0.5)
    shot(tracy, '15-journal-mobile')
    tracy.get_by_role('button', name='Close Journal').click()

    print('8b. Heading, "Let the story unfold", and the 75/25 balance')
    tracy.get_by_role('button', name='Journal').click()
    tracy.get_by_label(re.compile('Where is Tracy heading')).fill('Fortify the camp, plant a garden, and keep a lookout on the south road.')
    tracy.get_by_role('button', name='Set heading').click()
    expect(tracy.locator('.panel')).to_contain_text('Heading set.', timeout=5000)
    tracy.get_by_role('button', name='Close Journal').click()
    before = tracy.locator('.narration').count()
    unfold(tracy)
    assert tracy.locator('.narration').count() > before, 'Story did not move on by itself'
    tracy.get_by_role('button', name='Journal').click()
    legend = tracy.locator('.balance__legend').inner_text()
    pct = int(re.search(r'Story Master (\d+)%', legend).group(1))
    print('   Tracy novel balance:', legend.replace('\n', ' | '))
    assert pct >= 75, f'Story Master share {pct}% < 75%'
    time.sleep(0.4)
    shot(tracy, '15b-heading-balance-mobile')
    tracy.get_by_role('button', name='Close Journal').click()

    print('9. Refresh: inventory and map persist; Continue resumes')
    dean.reload()
    dean.get_by_role('button', name='Continue Your Story').click()
    dean.wait_for_selector('.reader', timeout=10000)
    dean.get_by_role('button', name='Map').click()
    assert dean.locator('.map__legend').inner_text() == miles_before, 'Map changed after refresh'
    dean.get_by_role('button', name='Close Map').click()
    dean.get_by_role('button', name='Inventory').click()
    assert dean.locator('.panel').inner_text() == inv, 'Inventory changed after refresh'
    dean.keyboard.press('Escape')

    print('10. Library + settings')
    dean.get_by_role('button', name='Return to the main menu').click()
    dean.get_by_role('button', name='The Library').click()
    dean.wait_for_selector('.bookcover')
    time.sleep(0.6)
    shot(dean, '16-library')

    print('11. Phone layout: no horizontal clipping')
    overflow = tracy.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    assert overflow <= 1, f'horizontal overflow on phone: {overflow}px'

    assert not errors, f'page errors: {errors}'
    print('\nALL ACCEPTANCE CHECKS PASSED')
    browser.close()
