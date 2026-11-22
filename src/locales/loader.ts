import type { LocaleLanguage, LocaleNamespace, LocaleResource } from '@/types/localization';

const localeModules = import.meta.glob<{ default: LocaleResource }>('./*/*.json');

const NAMESPACE_FILES: Record<LocaleNamespace, string> = {
  common: 'common',
  mafia: 'mafia',
  outsideStory: 'outside-story',
  whoAmI: 'who-am-i',
  guessWord: 'guess-the-word',
};

export async function loadLocaleNamespace(
  language: LocaleLanguage,
  namespace: LocaleNamespace,
): Promise<LocaleResource> {
  const fileName = NAMESPACE_FILES[namespace];
  const modulePath = './' + language + '/' + fileName + '.json';
  const loadModule = localeModules[modulePath];

  if (loadModule === undefined) {
    throw new Error('Missing locale resource: ' + modulePath);
  }

  const module = await loadModule();
  return module.default;
}
