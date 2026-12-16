import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../di/injection_container.dart';
import '../storage/local_storage.dart';

class AppStrings {
  const AppStrings(this.code);

  final String code;

  static const List<Map<String, String>> supportedLanguages = [
    {'code': 'en', 'name': 'English', 'native': 'English'},
    {'code': 'te', 'name': 'Telugu', 'native': 'తెలుగు'},
    {'code': 'hi', 'name': 'Hindi', 'native': 'हिन्दी'},
  ];

  static String speechLocaleFor(String code) {
    switch (code) {
      case 'te':
        return 'te_IN';
      case 'hi':
        return 'hi_IN';
      default:
        return 'en_IN';
    }
  }

  static const Map<String, Map<String, String>> _strings = {
    'en': {
      'hello': 'Hello',
      'signature_coaches': 'Signature Luxury Coaches',
      'where_next': 'Where are you travelling next?',
      'search_buses': 'Search Luxury Buses',
      'from_city': 'From City',
      'to_city': 'To City',
      'one_way': 'One-Way',
      'round_trip': 'Round-Trip',
      'departure_date': 'Departure Date',
      'return_date': 'Return Date',
      'voice_search': 'Voice Search',
      'listening_speak': 'Listening... Speak origin or destination city',
      'language': 'App Language',
      'language_sub': 'Switch UI between English, Telugu & Hindi',
      'account_profile': 'Account & Profile',
      'continue_google': 'Continue with Google',
      'travel_insurance': 'Travel Protection Cover',
      'resend_ticket': 'Resend Ticket (SMS / WhatsApp)',
      'crew_contact': 'Assigned Trip Crew',
      'call_masked': 'Masked Call',
      'why_price': 'Why this price?',
    },
    'te': {
      'hello': 'నమస్కారం',
      'signature_coaches': 'లగ్జరీ కోచ్ ప్రయాణం',
      'where_next': 'మీరు తదుపరి ఎక్కడికి ప్రయాణిస్తున్నారు?',
      'search_buses': 'బస్సులు వెతకండి',
      'from_city': 'బయలుదేరే నగరం',
      'to_city': 'గమ్యస్థానం నగరం',
      'one_way': 'ఒన్-వే',
      'round_trip': 'రౌండ్-ట్రిప్',
      'departure_date': 'ప్రయాణ తేదీ',
      'return_date': 'తిరుగు ప్రయాణ తేదీ',
      'voice_search': 'వాయిస్ సెర్చ్',
      'listening_speak': 'వింటున్నాము... నగరం పేరు చెప్పండి',
      'language': 'యాప్ భాష',
      'language_sub': 'ఇంగ్లీష్, తెలుగు & హిందీ మధ్య మార్చండి',
      'account_profile': 'ఖాతా & ప్రొఫైల్',
      'continue_google': 'గూగుల్‌తో కొనసాగండి',
      'travel_insurance': 'ప్రయాణ భద్రత బీమా',
      'resend_ticket': 'టికెట్ మళ్లీ పంపండి (SMS / WhatsApp)',
      'crew_contact': 'బస్సు సిబ్బంది వివరాలు',
      'call_masked': 'సురక్షిత కాల్',
      'why_price': 'ఈ ధర ఎందుకు?',
    },
    'hi': {
      'hello': 'नमस्ते',
      'signature_coaches': 'लक्ज़री कोच सेवाएं',
      'where_next': 'आप अगली यात्रा कहाँ कर रहे हैं?',
      'search_buses': 'लक्ज़री बसें खोजें',
      'from_city': 'प्रस्थान शहर',
      'to_city': 'गंतव्य शहर',
      'one_way': 'एक तरफ़ा',
      'round_trip': 'राउंड-ट्रिप',
      'departure_date': 'यात्रा तिथि',
      'return_date': 'वापसी तिथि',
      'voice_search': 'वॉयस सर्च',
      'listening_speak': 'सुन रहे हैं... शहर का नाम बोलें',
      'language': 'ऐप की भाषा',
      'language_sub': 'अंग्रेज़ी, तेलुगु और हिंदी में बदलें',
      'account_profile': 'खाता और प्रोफ़ाइल',
      'continue_google': 'Google से जारी रखें',
      'travel_insurance': 'यात्रा सुरक्षा बीमा',
      'resend_ticket': 'टिकट फिर भेजें (SMS / WhatsApp)',
      'crew_contact': 'निर्धारित बस क्रू',
      'call_masked': 'मास्क्ड कॉल',
      'why_price': 'यह किराया क्यों?',
    },
  };

  String tr(String key) {
    final table = _strings[code] ?? _strings['en']!;
    return table[key] ?? _strings['en']![key] ?? key;
  }
}

final languageProvider = NotifierProvider<LanguageNotifier, String>(
  LanguageNotifier.new,
);

class LanguageNotifier extends Notifier<String> {
  @override
  String build() => 'en';

  Future<void> loadSaved() async {
    final saved = await sl<LocalStorageService>().getPreferredLanguage();
    if (saved == 'te' || saved == 'hi' || saved == 'en') {
      state = saved;
    }
  }

  Future<void> setLanguage(String code) async {
    if (code != 'en' && code != 'te' && code != 'hi') return;
    state = code;
    await sl<LocalStorageService>().setPreferredLanguage(code);
  }
}

final stringsProvider = Provider<AppStrings>((ref) {
  final code = ref.watch(languageProvider);
  return AppStrings(code);
});
