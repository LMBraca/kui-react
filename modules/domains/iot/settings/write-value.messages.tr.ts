import type { IotMessages } from '../messages';
import type { SettingsMessages } from './messages';

/*
 * The Turkish texts of "Write a value" (NB phase 88, owner 2026-12-14): the settings views' `write` group and the errors it added, and the
 * command panel's lines (`IOT_MESSAGES.rpc`). Pass `settings` to `WriteValueForm`'s `messages` (or `SettingsTextProvider`) and `rpc` to the
 * kit's texts, or seed a host dictionary from them (next-boilerplate: `iot_device_settings.kit.write.*`, `iot_device_settings.kit.errors.*`
 * and `iot_device_profile.kit.rpc.*` in tr.json).
 */
export const WRITE_VALUE_MESSAGES_TR: {
  settings: { write: SettingsMessages['write']; errors: Pick<SettingsMessages['errors'], 'points_unsupported' | 'too_many_keys' | 'no_values'> };
  rpc: Pick<IotMessages['rpc'], 'writeValue' | 'writableKeys' | 'noWritableKeys' | 'settingsKeysHint'>;
} = {
  settings: {
    write: {
      title: 'Değer yaz',
      intro: 'Bu cihazın bir noktasını ya da ayarını seçin ve tek bir değer yazın. Noktalar canlı yazılır; ayar, Ayarlar sekmesinde olduğu gibi bölümünün istenen değeri olarak kaydedilir.',
      search: 'Anahtar ara',
      searchPlaceholder: 'Anahtar ya da ad',
      points: 'Noktalar',
      settings: 'Ayarlar',
      kindPoint: 'Nokta',
      kindSetting: 'Ayar',
      none: 'Bu cihazda buradan yazılabilecek bir değer yok.',
      noMatch: 'Aramanızla eşleşen anahtar yok.',
      choose: 'Listeden bir anahtar seçin.',
      value: 'Değer',
      current: 'Şu anki değer: {value}',
      currentUnknown: 'Şu anki değer bilinmiyor',
      readPoints: 'Şu anki değerleri oku',
      readingPoints: 'Okunuyor…',
      readPointsFailed: 'Cihaz değerleriyle yanıt vermedi.',
      range: '{min} ile {max} arası',
      min: 'En az {min}',
      max: 'En çok {max}',
      maxLength: 'En çok {n} karakter',
      on: 'Açık',
      off: 'Kapalı',
      write: 'Yaz',
      writing: 'Yazılıyor…',
      writtenPoint: 'Cihaza gönderildi. Yanıtı komut geçmişinde.',
      writtenSetting: 'İstenen değer olarak kaydedildi. Cihaza gönderiliyor…',
      unchanged: 'Cihazda bu değer zaten var.',
      trialNote: 'Cihaz bu değişikliği dener ve yalnızca platforma yeniden ulaşırsa ({seconds} sn içinde) korur.',
      openInSettings: 'Ayarlarda aç',
      confirmTitle: '{key} yazılsın mı?',
      confirmDangerous: 'Bu değer cihazın bağlantısını kesebilir ya da çalıştırdığı işi durdurabilir. Yazmadan önce kontrol edin.',
      confirmPhrase: 'Onaylamak için {phrase} yazın',
      confirm: 'Yine de yaz',
      blockedClass: 'Rolünüz bu değeri değiştiremez.',
      blockedSection: 'Bir çalışma alanı politikası sizi bu bölümden uzak tutuyor.',
      blockedNotWritable: 'Bu yazılımın destek süresi doldu: ayarları yalnızca okunabilir.',
      blockedPoints: 'Nokta yazma burada kullanılamıyor.',
      unsupported: 'Bu cihaz buradan değer almıyor.',
    },
    errors: {
      points_unsupported: 'Bu cihaz nokta yazmayı desteklemiyor.',
      too_many_keys: 'Tek yazmada çok fazla değer var.',
      no_values: 'Yazılacak bir değer seçin.',
    },
  },
  rpc: {
    writeValue: 'Değer yaz',
    writableKeys: 'Bu cihazda yazabileceğiniz anahtarlar: {keys}',
    noWritableKeys: 'Bu cihazda buradan yazabileceğiniz bir nokta yok.',
    settingsKeysHint: '{keys}: bu cihazın ayarları. Bunları "Değer yaz" ile ya da Ayarlar sekmesinde değiştirin.',
  },
};
