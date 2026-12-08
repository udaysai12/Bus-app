import 'package:flutter/material.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';

class SavedPassengersScreen extends StatefulWidget {
  const SavedPassengersScreen({super.key});

  @override
  State<SavedPassengersScreen> createState() => _SavedPassengersScreenState();
}

class _SavedPassengersScreenState extends State<SavedPassengersScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool forceRefresh = false}) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.passengers,
        cacheKey: 'passengers_list',
        cacheTtl: const Duration(minutes: 10),
        forceRefresh: forceRefresh,
      );
      if (mounted) {
        setState(() {
          _items = (res['data'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  Future<void> _addPassenger() async {
    final nameCtrl = TextEditingController();
    final ageCtrl = TextEditingController();
    String gender = 'MALE';

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Saved Traveler'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
            const SizedBox(height: 10),
            TextField(
              controller: ageCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Age'),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: gender,
              items: const [
                DropdownMenuItem(value: 'MALE', child: Text('Male')),
                DropdownMenuItem(value: 'FEMALE', child: Text('Female')),
                DropdownMenuItem(value: 'OTHER', child: Text('Other')),
              ],
              onChanged: (v) => gender = v ?? 'MALE',
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );

    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      try {
        await sl<DioClient>().post(ApiEndpoints.passengers, data: {
          'fullName': nameCtrl.text.trim(),
          'age': int.tryParse(ageCtrl.text.trim()) ?? 25,
          'gender': gender,
        });
        await sl<DioClient>().invalidateCache('passengers_list');
        ShowSnackBar.success('Traveler saved');
        _load(forceRefresh: true);
      } catch (e) {
        ShowSnackBar.error(e.toString());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return CommonScaffold(
      appBar: const CommonAppBar(title: 'Saved Travelers'),
      floatingActionButton: FloatingActionButton(
        onPressed: _addPassenger,
        child: const Icon(Icons.person_add),
      ),
      body: _loading
          ? const LoadingSkeletonList(itemCount: 3)
          : _error != null
              ? ErrorStateView(message: _error!, onRetry: _load)
              : _items.isEmpty
              ? EmptyStateView(
                  icon: Icons.people_outline,
                  title: 'No saved travelers',
                  subtitle: 'Add frequent co-travelers for faster booking.',
                  actionLabel: 'Add Traveler',
                  onAction: _addPassenger,
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final p = _items[idx];
                    return Card(
                      margin: EdgeInsets.zero,
                      child: ListTile(
                        leading: const CircleAvatar(child: Icon(Icons.person)),
                        title: Text(p['fullName']?.toString() ?? ''),
                        subtitle: Text('${p['age']} yrs • ${p['gender']}'),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () async {
                            await sl<DioClient>().delete(
                              ApiEndpoints.passengerById(p['id'].toString()),
                            );
                            await sl<DioClient>().invalidateCache('passengers_list');
                            _load(forceRefresh: true);
                          },
                        ),
                      ),
                    );
                  },
                ),
    );
  }
}
