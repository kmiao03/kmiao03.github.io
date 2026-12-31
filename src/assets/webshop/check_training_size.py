"""Estimate training rows for the pinned WebShop search ZIP. Python 3.10+, offline."""
from pathlib import Path
from zipfile import ZipFile
import sys,hashlib,json,pickletools,struct

def verify(path,expected):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):
            h.update(block)
    assert h.hexdigest()==expected


def training_size():
    verify(SEARCH,'7b1d8a1bc3faf2a6ce0daf168f2b3f8ca77f88229cf2dbd7b650cf5eb50b190c')
    with ZipFile(SEARCH) as z:
        config=json.loads(z.read('checkpoint-800/config.json'))
        state=json.loads(z.read('checkpoint-800/trainer_state.json'))
        assert config['transformers_version']=='4.17.0'
        with z.open('checkpoint-800/pytorch_model.bin') as stream:
            b=stream.read(64000)
    # Only parse literal metadata opcodes in this specific file, never load pickle.
    assert b[:4]==b'PK\x03\x04' and b[30:46]==b'archive/data.pkl'
    off=30+sum(struct.unpack_from('<HH',b,26))
    ops=list(pickletools.genops(b[off:]))
    sizes={}
    for i,(o,arg,_) in enumerate(ops):
        if o.name=='BINUNICODE' and (arg=='final_logits_bias' or arg.endswith(('.weight','.bias'))):
            key=arg
        if o.name=='BINPERSID':
            assert ops[i-2][0].name=='TUPLE' and isinstance(ops[i-3][1],int)
            assert key not in sizes
            sizes[key]=ops[i-3][1]
            # These tensors reference the memo entry for the shared token storage.
            if key=='model.shared.weight':
                assert ops[i-5][0].name=='BINPUT'
                shared=ops[i-5][1]
            if key.endswith('embed_tokens.weight') or key=='lm_head.weight':
                assert ops[i-5][0].name=='BINGET' and ops[i-5][1]==shared
    non_emb=sum(v for k,v in sizes.items() if k not in ('final_logits_bias','lm_head.weight','model.shared.weight')
                and not k.endswith(('embed_tokens.weight','embed_positions.weight')))
    # Independent BART-base count: 4 projections per attention block, 2 feedforward
    # projections, 2 or 3 layer norms, plus 2 input layer norms.
    d=config['d_model']
    attention=4*(d*d+d)
    ff=lambda f: d*f+f+f*d+d
    enc=attention+ff(config['encoder_ffn_dim'])+4*d
    dec=2*attention+ff(config['decoder_ffn_dim'])+6*d
    assert non_emb==config['encoder_layers']*enc+config['decoder_layers']*dec+4*d
    # Assumptions: HF 4.17.0 default accounting, one device, fresh run, no
    # custom sampler, released input width, one batch of four per update,
    # no dropped final batch. See reproduction/reproduce.py for static argument checks.
    steps,rem=divmod(state['max_steps'],state['num_train_epochs'])
    assert not rem and abs(state['global_step']/steps-state['epoch'])<1e-8
    complete,partial=divmod(state['global_step'],steps)
    assert partial<steps-1
    seen,remainder=divmod(int(state['total_flos']),6*256*non_emb)
    assert remainder==0
    candidates={k:complete*k+4*partial for k in range((steps-1)*4+1,steps*4+1)}
    return dict(parameters_excluding_embeddings=non_emb, tensor_entries=len(sizes),
                total_flos=state['total_flos'], counted_presentations=seen,
                complete_epochs=complete, additional_steps=partial,
                presentations_by_candidate=candidates, matching_sizes=[k for k,v in candidates.items() if v==seen])


if __name__=='__main__':
    if not __debug__ or len(sys.argv)!=2:
        raise SystemExit('python check_training_size.py search_il_checkpoint_800.zip')
    SEARCH=Path(sys.argv[1])
    print(json.dumps(training_size(),indent=2))
