import React, { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, FlatList,
  Modal, TextInput, Alert, SafeAreaView, StatusBar
} from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import {
  initDB, adicionarAudio, listarAudios,
  atualizarTituloAudio, excluirAudio
} from './db';

export default function App() {
  const [audios, setAudios] = useState([]);
  const [recording, setRecording] = useState(null);
  const [sound, setSound] = useState(null);
  const [playingId, setPlayingId] = useState(null);
  const [isPaused, setIsPaused] = useState(false);

  const [modalSalvarVisible, setModalSalvarVisible] = useState(false);
  const [tempUri, setTempUri] = useState('');
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState('Geral');

  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const [editId, setEditId] = useState(null);
  const [novoTitulo, setNovoTitulo] = useState('');

  useEffect(() => {
    (async () => {
      await initDB();
      await carregarLista();
    })();

    return () => {
      if (sound) sound.unloadAsync();
    };
  }, []);

  const carregarLista = async () => {
    const dados = await listarAudios();
    setAudios(dados);
  };

  const iniciarGravacao = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Permissão negada', 'Precisamos de acesso ao microfone para gravar.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
    } catch (err) {
      Alert.alert('Erro', 'Não foi possível iniciar a gravação.');
    }
  };

  const pararGravacao = async () => {
    setRecording(undefined);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setTempUri(uri);
    setTitulo('');
    setCategoria('Geral');
    setModalSalvarVisible(true);
  };

  const salvarNota = async () => {
    if (!titulo.trim()) {
      Alert.alert('Atenção', 'Digite um título para o áudio.');
      return;
    }

    try {
      const nomeArquivo = `audio_${Date.now()}.m4a`;
      const caminhoPermanente = FileSystem.documentDirectory + nomeArquivo;
      await FileSystem.moveAsync({ from: tempUri, to: caminhoPermanente });

      const dataAtual = new Date().toLocaleString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });

      await adicionarAudio(titulo, categoria, caminhoPermanente, dataAtual);
      setModalSalvarVisible(false);
      await carregarLista();
    } catch (error) {
      Alert.alert('Erro', 'Falha ao salvar o arquivo de áudio.');
    }
  };

  const tocarOuPausar = async (item) => {
    try {
      if (playingId === item.id && sound) {
        if (isPaused) {
          await sound.playAsync();
          setIsPaused(false);
        } else {
          await sound.pauseAsync();
          setIsPaused(true);
        }
        return;
      }

      if (sound) {
        await sound.unloadAsync();
      }

      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: item.caminho_arquivo },
        { shouldPlay: true }
      );

      setSound(newSound);
      setPlayingId(item.id);
      setIsPaused(false);

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          setPlayingId(null);
          setIsPaused(false);
        }
      });
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível reproduzir este áudio.');
    }
  };

  const pararReproducao = async () => {
    if (sound) {
      await sound.stopAsync();
      await sound.unloadAsync();
      setSound(null);
      setPlayingId(null);
      setIsPaused(false);
    }
  };

  const abrirModalEditar = (item) => {
    setEditId(item.id);
    setNovoTitulo(item.titulo);
    setModalEditarVisible(true);
  };

  const confirmarEdicao = async () => {
    if (!novoTitulo.trim()) return;
    await atualizarTituloAudio(editId, novoTitulo);
    setModalEditarVisible(false);
    await carregarLista();
  };

  const confirmarExclusao = (item) => {
    Alert.alert('Excluir Áudio', `Deseja apagar "${item.titulo}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          if (playingId === item.id) await pararReproducao();
          await excluirAudio(item.id);
          await FileSystem.deleteAsync(item.caminho_arquivo, { idempotent: true });
          await carregarLista();
        },
      },
    ]);
  };

  const renderItem = ({ item }) => {
    const isTocandoEste = playingId === item.id;

    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.cardTitulo}>{item.titulo}</Text>
          <Text style={styles.cardMeta}>{item.categoria} • {item.data}</Text>
        </View>

        <View style={styles.cardControles}>
          <TouchableOpacity onPress={() => tocarOuPausar(item)} style={styles.iconBtn}>
            <Ionicons
              name={isTocandoEste && !isPaused ? 'pause-circle' : 'play-circle'}
              size={34}
              color="#2563EB"
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={pararReproducao}
            disabled={!isTocandoEste}
            style={styles.iconBtn}
          >
            <Ionicons
              name="stop-circle"
              size={34}
              color={isTocandoEste ? '#DC2626' : '#CBD5E1'}
            />
          </TouchableOpacity>

          <TouchableOpacity onPress={() => abrirModalEditar(item)} style={styles.iconBtn}>
            <Ionicons name="pencil" size={22} color="#475569" />
          </TouchableOpacity>

          <TouchableOpacity onPress={() => confirmarExclusao(item)} style={styles.iconBtn}>
            <Ionicons name="trash" size={22} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Text style={styles.header}>Minhas Notas de Voz</Text>

      <FlatList
        data={audios}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={
          <Text style={styles.vazio}>Nenhuma gravação salva ainda.</Text>
        }
      />

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.btnGravar, recording && styles.btnGravando]}
          onPress={recording ? pararGravacao : iniciarGravacao}
        >
          <Ionicons name={recording ? 'stop' : 'mic'} size={28} color="#FFF" />
          <Text style={styles.btnGravarTexto}>
            {recording ? 'Parar e Salvar' : 'Gravar Novo Áudio'}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal visible={modalSalvarVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Salvar Gravação</Text>
            <TextInput
              style={styles.input}
              placeholder="Título da nota (ex: Aula Mobile)"
              value={titulo}
              onChangeText={setTitulo}
            />
            <View style={styles.categoriasRow}>
              {['Geral', 'Estudos', 'Trabalho', 'Ideias'].map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catChip, categoria === cat && styles.catChipAtivo]}
                  onPress={() => setCategoria(cat)}
                >
                  <Text style={categoria === cat ? styles.catTextAtivo : styles.catText}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.btnConfirmar} onPress={salvarNota}>
              <Text style={styles.btnConfirmarTexto}>Salvar no Banco</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={modalEditarVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Renomear Áudio</Text>
            <TextInput
              style={styles.input}
              value={novoTitulo}
              onChangeText={setNovoTitulo}
            />
            <View style={styles.modalBotoes}>
              <TouchableOpacity
                style={[styles.btnConfirmar, { backgroundColor: '#94A3B8', flex: 1, marginRight: 8 }]}
                onPress={() => setModalEditarVisible(false)}
              >
                <Text style={styles.btnConfirmarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnConfirmar, { flex: 1 }]}
                onPress={confirmarEdicao}
              >
                <Text style={styles.btnConfirmarTexto}>Atualizar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingTop: 30 },
  header: { fontSize: 24, fontWeight: 'bold', color: '#0F172A', padding: 20, paddingBottom: 10 },
  lista: { paddingHorizontal: 20, paddingBottom: 100 },
vazio: { textAlign: 'center', color: '#64748B', marginTop: 50, fontSize: 16 },
card: {
backgroundColor: '#FFF', borderRadius: 12, padding: 15, marginBottom: 12,
flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4
},
cardInfo: { flex: 1, paddingRight: 10 },
cardTitulo: { fontSize: 16, fontWeight: 'bold', color: '#1E293B' },
cardMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
cardControles: { flexDirection: 'row', alignItems: 'center' },
iconBtn: { marginLeft: 8 },
footer: {
position: 'absolute', bottom: 0, left: 0, right: 0,
padding: 20, backgroundColor: '#F8FAFC', borderTopWidth: 1, borderColor: '#E2E8F0'
},
btnGravar: {
backgroundColor: '#2563EB', flexDirection: 'row', alignItems: 'center',
justifyContent: 'center', padding: 16, borderRadius: 30
},
btnGravando: { backgroundColor: '#DC2626' },
btnGravarTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 16, marginLeft: 8 },
modalOverlay: {
flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
justifyContent: 'center', padding: 20
},
modalBox: { backgroundColor: '#FFF', borderRadius: 16, padding: 20 },
modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, color: '#0F172A' },
input: {
borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8,
padding: 12, fontSize: 16, marginBottom: 15
},
categoriasRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 15, gap: 8 },
catChip: {
paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20,
backgroundColor: '#E2E8F0'
},
catChipAtivo: { backgroundColor: '#2563EB' },
catText: { color: '#334155', fontSize: 13 },
catTextAtivo: { color: '#FFF', fontSize: 13, fontWeight: 'bold' },
btnConfirmar: {
backgroundColor: '#2563EB', padding: 14, borderRadius: 8, alignItems: 'center'
},
btnConfirmarTexto: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
modalBotoes: { flexDirection: 'row' }
});