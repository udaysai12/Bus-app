import 'package:get_it/get_it.dart';
import '../network/dio_client.dart';
import '../network/socket_service.dart';
import '../services/conductor_offline_service.dart';
import '../storage/app_cache_service.dart';
import '../storage/local_storage.dart';
import '../storage/secure_storage.dart';
import '../../features/authentication/repository/auth_repository.dart';
import '../../features/booking_summary/repository/booking_repository.dart';
import '../../features/conductor/repository/conductor_repository.dart';
import '../../features/driver/repository/driver_repository.dart';
import '../../features/locations/repository/locations_repository.dart';
import '../../features/search/repository/search_repository.dart';
import '../../features/seat_selection/repository/seat_repository.dart';

final GetIt sl = GetIt.instance;

Future<void> initDependencies() async {
  if (sl.isRegistered<DioClient>()) return;

  sl.registerLazySingleton<SecureStorageService>(() => const SecureStorageService());
  sl.registerLazySingleton<LocalStorageService>(() => LocalStorageService());
  sl.registerLazySingleton<AppCacheService>(() => AppCacheService());
  sl.registerLazySingleton<ConductorOfflineService>(() => ConductorOfflineService());
  sl.registerLazySingleton<SocketService>(() => SocketService());
  sl.registerLazySingleton<DioClient>(
    () => DioClient(
      secureStorage: sl<SecureStorageService>(),
      cache: sl<AppCacheService>(),
    ),
  );

  sl.registerLazySingleton<AuthRepository>(
    () => AuthRepository(
      dioClient: sl<DioClient>(),
      secureStorage: sl<SecureStorageService>(),
      socketService: sl<SocketService>(),
    ),
  );
  sl.registerLazySingleton<LocationsRepository>(
    () => LocationsRepository(
      dioClient: sl<DioClient>(),
      localStorage: sl<LocalStorageService>(),
    ),
  );
  sl.registerLazySingleton<SearchRepository>(
    () => SearchRepository(dioClient: sl<DioClient>()),
  );
  sl.registerLazySingleton<SeatRepository>(
    () => SeatRepository(dioClient: sl<DioClient>()),
  );
  sl.registerLazySingleton<BookingRepository>(
    () => BookingRepository(dioClient: sl<DioClient>()),
  );
  sl.registerLazySingleton<ConductorRepository>(
    () => ConductorRepository(
      dioClient: sl<DioClient>(),
      offlineService: sl<ConductorOfflineService>(),
    ),
  );
  sl.registerLazySingleton<DriverRepository>(
    () => DriverRepository(dioClient: sl<DioClient>()),
  );
}
