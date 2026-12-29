import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Support from '@/views/Support.vue';

const { toastCreate, toastDismiss, toastGetTop, present, alertCreate, leaveGuard, mode } = vi.hoisted(() => ({
  toastCreate: vi.fn(),
  toastDismiss: vi.fn(),
  toastGetTop: vi.fn(),
  mode: { current: 'md' },
  present: vi.fn(),
  alertCreate: vi.fn(),
  leaveGuard: { current: null as null | (() => Promise<boolean>) },
}));

vi.mock('vue-router', () => ({
  onBeforeRouteLeave: (guard: () => Promise<boolean>) => {
    leaveGuard.current = guard;
  },
}));
vi.mock('@ionic/vue', async () => {
  const { ionInput, ionTags } = await import('./ionicStubs');
  return {
    ...ionTags('IonPage', 'IonHeader', 'IonToolbar', 'IonButtons', 'IonMenuButton', 'IonButton', 'IonContent'),
    ...ionTags('IonTitle', 'IonIcon', 'IonItem', 'IonList', 'IonNote', 'IonText'),
    IonTextarea: ionInput('ion-textarea'),
    alertController: { create: alertCreate },
    toastController: { create: toastCreate, dismiss: toastDismiss, getTop: toastGetTop },
    getMode: () => mode.current,
  };
});

type AlertOptions = { header: string; message: string; buttons: { text: string; role: string }[] };

// Answers the leave alert with the button that has this role.
const answerLeaveAlert = (role: string) =>
  alertCreate.mockResolvedValue({ present: vi.fn(), onDidDismiss: () => Promise.resolve({ role }) });

// Runs the page's leave guard; true lets the navigation continue.
const leave = () => leaveGuard.current!();

const toastMessages = () => toastCreate.mock.calls.map(([options]) => options.message);

// Ionic shows the textarea's error text when it has both of these classes.
const showsError = (wrapper: ReturnType<typeof mount>) => {
  const classes = wrapper.find('textarea').classes();
  return classes.includes('ion-touched') && classes.includes('ion-invalid');
};

const submit = async (wrapper: ReturnType<typeof mount>) => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

// The line under the iOS form, a hint that turns into the required message.
const hint = (wrapper: ReturnType<typeof mount>) => wrapper.find('ion-note.form-hint');

const mountSupport = async () => {
  const wrapper = mount(Support);
  await flushPromises();
  return wrapper;
};

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  toastCreate.mockResolvedValue({ present });
  toastDismiss.mockResolvedValue(true);
  toastGetTop.mockResolvedValue(undefined);
  leaveGuard.current = null;
  mode.current = 'md';
});

describe('Support', () => {
  it('does not open a toast until a message is sent', async () => {
    await mountSupport();

    expect(toastCreate).not.toHaveBeenCalled();
  });

  it('confirms a sent message and clears the form', async () => {
    const wrapper = await mountSupport();
    await wrapper.find('textarea').setValue('The schedule is great!');

    await submit(wrapper);

    expect(toastMessages()).toEqual(['Your message was not sent. This is a demo.']);
    expect(present).toHaveBeenCalledTimes(1);
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('');
    expect(toastDismiss).not.toHaveBeenCalled();
  });

  it('closes a confirmation that is still open before showing the next', async () => {
    const wrapper = await mountSupport();
    toastGetTop.mockResolvedValue({});
    await wrapper.find('textarea').setValue('So is the map!');

    await submit(wrapper);

    expect(toastDismiss).toHaveBeenCalledTimes(1);
    expect(toastDismiss.mock.invocationCallOrder[0]).toBeLessThan(toastCreate.mock.invocationCallOrder[0]);
    expect(toastMessages()).toEqual(['Your message was not sent. This is a demo.']);
  });

  it('does not send an empty message and shows the required error', async () => {
    const wrapper = await mountSupport();
    expect(showsError(wrapper)).toBe(false);

    await submit(wrapper);

    expect(toastCreate).not.toHaveBeenCalled();
    expect(showsError(wrapper)).toBe(true);
    expect(wrapper.find('textarea').attributes('error-text')).toBe('Support message is required');
  });

  it('shows the required error once the message is touched', async () => {
    const wrapper = await mountSupport();

    await wrapper.find('textarea').trigger('blur');

    expect(showsError(wrapper)).toBe(true);
  });

  it('does not show the required error after a message is sent', async () => {
    const wrapper = await mountSupport();
    await wrapper.find('textarea').setValue('The schedule is great!');
    await wrapper.find('textarea').trigger('blur');

    await submit(wrapper);

    expect(showsError(wrapper)).toBe(false);
  });

  it('clears the required error as soon as a message is typed', async () => {
    const wrapper = await mountSupport();
    await submit(wrapper);

    await wrapper.find('textarea').setValue('H');

    expect(showsError(wrapper)).toBe(false);
  });

  it('leaves without asking when the message is empty or blank', async () => {
    const wrapper = await mountSupport();

    expect(await leave()).toBe(true);

    await wrapper.find('textarea').setValue('   ');
    expect(await leave()).toBe(true);
    expect(alertCreate).not.toHaveBeenCalled();
  });

  it('asks before leaving with an unsent message and stays on Stay', async () => {
    const wrapper = await mountSupport();
    await wrapper.find('textarea').setValue('Unsent message');
    answerLeaveAlert('cancel');

    expect(await leave()).toBe(false);

    const [options] = alertCreate.mock.calls[0] as [AlertOptions];
    expect(options.header).toBe('Leave this page?');
    expect(options.message).toBe(
      'Are you sure you want to leave this page? Your support message will not be submitted.',
    );
    expect(options.buttons).toEqual([
      { text: 'Stay', role: 'cancel' },
      { text: 'Leave', role: 'confirm' },
    ]);
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('Unsent message');
  });

  it('leaves with an unsent message on Leave', async () => {
    const wrapper = await mountSupport();
    await wrapper.find('textarea').setValue('Unsent message');
    answerLeaveAlert('confirm');

    expect(await leave()).toBe(true);
    expect(alertCreate).toHaveBeenCalledTimes(1);
  });

  describe('on iOS', () => {
    beforeEach(() => {
      mode.current = 'ios';
    });

    it('turns the hint under the message into the required message when sent empty', async () => {
      const wrapper = await mountSupport();
      expect(hint(wrapper).text()).toBe('Ask a question or tell us what went wrong');
      expect(hint(wrapper).classes()).not.toContain('form-hint-error');

      await submit(wrapper);

      expect(hint(wrapper).text()).toBe('Support message is required');
      expect(hint(wrapper).classes()).toContain('form-hint-error');
      // The Message label turns red along with it
      expect(showsError(wrapper)).toBe(true);

      await wrapper.find('textarea').setValue('H');

      expect(hint(wrapper).text()).toBe('Ask a question or tell us what went wrong');
      expect(showsError(wrapper)).toBe(false);
    });
  });

  describe('when the keyboard opens', () => {
    // Lays out the page: a logo at 16-60, the heading at 76 and the message at 150-370 in a 330px tall scroll area
    const layOut = (wrapper: ReturnType<typeof mount>) => {
      const box = (top: number, bottom: number) => () => ({ top, bottom }) as DOMRect;
      const scrollEl = { scrollTop: 0, clientHeight: 330, scrollTo: vi.fn(), getBoundingClientRect: box(0, 330) };
      (wrapper.find('ion-content').element as HTMLIonContentElement).getScrollElement = () =>
        Promise.resolve(scrollEl as unknown as HTMLElement);
      wrapper.find('.form-logo').element.getBoundingClientRect = box(16, 60);
      wrapper.find('.form-header h1').element.getBoundingClientRect = box(76, 104);
      wrapper.find('textarea').element.getBoundingClientRect = box(150, 370);
      return scrollEl;
    };

    const keyboardOpens = async () => {
      window.dispatchEvent(new Event('ionKeyboardDidShow'));
      await flushPromises();
    };

    it('starts the page at the heading instead of cutting off the logo', async () => {
      const wrapper = mount(Support, { attachTo: document.body });
      await flushPromises();
      const scrollEl = layOut(wrapper);
      (wrapper.find('textarea').element as HTMLTextAreaElement).focus();

      await keyboardOpens();

      expect(scrollEl.scrollTo).toHaveBeenCalledWith({ top: 68, behavior: 'smooth' });
    });

    it('leaves the page alone when the message is not focused', async () => {
      const wrapper = mount(Support, { attachTo: document.body });
      await flushPromises();
      const scrollEl = layOut(wrapper);

      await keyboardOpens();

      expect(scrollEl.scrollTo).not.toHaveBeenCalled();
    });

    it('leaves iOS alone', async () => {
      mode.current = 'ios';
      const wrapper = mount(Support, { attachTo: document.body });
      await flushPromises();
      const scrollEl = layOut(wrapper);
      (wrapper.find('textarea').element as HTMLTextAreaElement).focus();

      await keyboardOpens();

      expect(scrollEl.scrollTo).not.toHaveBeenCalled();
    });
  });
});
